/**
 * Shared plumbing for the client-side A/B tests in this folder
 * (bookingShortForm, stickyCtaLine, homeHeroCta): the same read-then-expose
 * shape written once. Copied from GrooveSheet's lib/experiments/clientFlag.ts
 * and adapted to this site's PostHog snippet.
 *
 * PostHog here is the inline loader in src/app/layout.tsx. It skips visitors
 * who declined consent and starts late (page load plus an idle slot), so
 * `window.posthog` is missing at first, then a stub, then the real SDK. Nothing
 * here imports posthog-js; it all goes through `window.posthog`.
 *
 *   readClientVariant   the visitor's variant from the flags posthog-js already
 *                       holds, with no event. null when they have none (flags
 *                       blocked, consent declined, not loaded yet, flag off):
 *                       they get control and stay out of the analysis.
 *   exposeClientVariant record the exposure by reading the flag for real, so
 *                       posthog-js sends `$feature_flag_called` and its own
 *                       `$experiment_exposure`. Waits for the flags to load,
 *                       fires once per flag per page load, and never fires for
 *                       a visitor who has no variant.
 *   subscribeToFlags    run a callback now and whenever flags load, polling for
 *                       the late loader.
 *
 * QA override: `?fr_exp=<flag>:<variant>` on any URL shows that variant for the
 * rest of the tab's session (kept in sessionStorage) and sends NO exposure, so
 * looking at a variant never lands in the results. `?fr_exp=off` clears it.
 */

const FORCE_PARAM = "fr_exp"
const FORCE_KEY = "fr_exp_force"

/** How often and for how long to wait for the late PostHog loader. */
const POLL_MS = 1000
const POLL_LIMIT_MS = 60_000

interface PostHogLike {
  __loaded?: boolean
  getFeatureFlag?: (flag: string, options?: { send_event?: boolean }) => unknown
  onFeatureFlags?: (callback: () => void) => unknown
}

function posthog(): PostHogLike | undefined {
  if (typeof window === "undefined") return undefined
  return (window as unknown as { posthog?: PostHogLike }).posthog
}

function forcedVariants(): Record<string, string> {
  if (typeof window === "undefined") return {}
  let stored: Record<string, string> = {}
  try {
    stored = JSON.parse(window.sessionStorage.getItem(FORCE_KEY) || "{}") || {}
  } catch {
    stored = {}
  }
  try {
    const param = new URLSearchParams(window.location.search).get(FORCE_PARAM)
    if (param) {
      if (param === "off") stored = {}
      else {
        const [flag, variant] = param.split(":")
        if (flag && variant) stored = { ...stored, [flag]: variant }
      }
      window.sessionStorage.setItem(FORCE_KEY, JSON.stringify(stored))
    }
  } catch {
    /* storage blocked: the URL still works for this page */
  }
  return stored
}

/** The QA override for this flag, when a valid one is set. */
export function forcedVariant<V extends string>(flag: string, isVariant: (v: unknown) => v is V): V | null {
  const value = forcedVariants()[flag]
  return isVariant(value) ? value : null
}

/** The visitor's variant, or null. Never sends an event, never throws. */
export function readClientVariant<V extends string>(flag: string, isVariant: (v: unknown) => v is V): V | null {
  const forced = forcedVariant(flag, isVariant)
  if (forced) return forced
  try {
    const ph = posthog()
    if (!ph || !ph.__loaded || typeof ph.getFeatureFlag !== "function") return null
    const value = ph.getFeatureFlag(flag, { send_event: false })
    return isVariant(value) ? value : null
  } catch {
    return null
  }
}

/**
 * Call `callback` once PostHog has flags, and again whenever they reload.
 * Polls for `window.posthog` because the loader may not exist yet (or never
 * will, for a visitor who declined). Returns the cleanup.
 */
export function subscribeToFlags(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  let cancelled = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let unsubscribe: (() => void) | undefined
  const started = Date.now()

  const attach = () => {
    if (cancelled) return
    const ph = posthog()
    if (ph && typeof ph.onFeatureFlags === "function") {
      try {
        const stop = ph.onFeatureFlags(() => {
          if (!cancelled) callback()
        })
        if (typeof stop === "function") unsubscribe = stop as () => void
      } catch {
        /* measurement is best-effort */
      }
      return
    }
    if (Date.now() - started < POLL_LIMIT_MS) timer = setTimeout(attach, POLL_MS)
  }
  attach()

  return () => {
    cancelled = true
    if (timer) clearTimeout(timer)
    try {
      unsubscribe?.()
    } catch {
      /* already gone */
    }
  }
}

const exposed = new Set<string>()
const waiting = new Map<string, () => void>()

/**
 * Record that the visitor has now seen their variant (or, in control, the
 * moment they would have). Safe to call before PostHog exists: it waits. Skipped
 * under the QA override and for visitors with no variant.
 */
export function exposeClientVariant<V extends string>(flag: string, isVariant: (v: unknown) => v is V): void {
  if (exposed.has(flag) || waiting.has(flag)) return
  if (forcedVariant(flag, isVariant)) return

  const attempt = () => {
    if (exposed.has(flag)) return
    try {
      const ph = posthog()
      if (!ph || typeof ph.getFeatureFlag !== "function") return
      if (!isVariant(ph.getFeatureFlag(flag, { send_event: false }))) return
      exposed.add(flag)
      ph.getFeatureFlag(flag)
    } catch {
      /* measurement is best-effort */
    }
    if (exposed.has(flag)) {
      waiting.get(flag)?.()
      waiting.delete(flag)
    }
  }
  waiting.set(flag, subscribeToFlags(attempt))
}

/** Test hook. */
export function _resetClientExposure(): void {
  exposed.clear()
  for (const stop of waiting.values()) stop()
  waiting.clear()
  try {
    window.sessionStorage.removeItem(FORCE_KEY)
  } catch {
    /* nothing to clear */
  }
}
