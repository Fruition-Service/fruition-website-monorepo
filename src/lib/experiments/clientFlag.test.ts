import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  _resetClientExposure,
  exposeClientVariant,
  forcedVariant,
  readClientVariant,
} from "./clientFlag"
import { isBookingShortFormVariant } from "./bookingShortForm"
import { isStickyCtaLineVariant } from "./stickyCtaLine"
import { isHomeHeroCtaVariant } from "./homeHeroCta"

type Flags = Record<string, string | boolean | undefined>

/** A stand-in for the real SDK once it has loaded its flags. */
function loadPostHog(flags: Flags) {
  const calls: { flag: string; sendEvent: boolean }[] = []
  const callbacks: (() => void)[] = []
  const ph = {
    __loaded: true,
    getFeatureFlag: vi.fn((flag: string, options?: { send_event?: boolean }) => {
      calls.push({ flag, sendEvent: options?.send_event !== false })
      return flags[flag]
    }),
    onFeatureFlags: vi.fn((cb: () => void) => {
      callbacks.push(cb)
      cb()
      return () => {}
    }),
  }
  ;(window as unknown as { posthog?: unknown }).posthog = ph
  return { ph, calls, callbacks }
}

const FLAG = "booking-short-form"

function setUrl(search: string) {
  window.history.replaceState(null, "", `/${search}`)
}

describe("client flag helper", () => {
  beforeEach(() => {
    _resetClientExposure()
    setUrl("")
  })
  afterEach(() => {
    delete (window as unknown as { posthog?: unknown }).posthog
    _resetClientExposure()
    setUrl("")
  })

  it("gives control (null) when PostHog is absent or not loaded", () => {
    expect(readClientVariant(FLAG, isBookingShortFormVariant)).toBeNull()
    ;(window as unknown as { posthog?: unknown }).posthog = { __loaded: false }
    expect(readClientVariant(FLAG, isBookingShortFormVariant)).toBeNull()
  })

  it("reads the variant without sending an event", () => {
    const { calls } = loadPostHog({ [FLAG]: "short" })
    expect(readClientVariant(FLAG, isBookingShortFormVariant)).toBe("short")
    expect(calls.every((c) => !c.sendEvent)).toBe(true)
  })

  it("treats a missing flag or an unknown value as control", () => {
    loadPostHog({ [FLAG]: undefined })
    expect(readClientVariant(FLAG, isBookingShortFormVariant)).toBeNull()
    loadPostHog({ [FLAG]: "something-else" })
    expect(readClientVariant(FLAG, isBookingShortFormVariant)).toBeNull()
  })

  it("exposes once per page load, in control and in the variant", () => {
    const { calls } = loadPostHog({ [FLAG]: "control" })
    exposeClientVariant(FLAG, isBookingShortFormVariant)
    exposeClientVariant(FLAG, isBookingShortFormVariant)
    expect(calls.filter((c) => c.sendEvent)).toHaveLength(1)
  })

  it("never exposes a visitor who has no variant", () => {
    const { calls } = loadPostHog({ [FLAG]: undefined })
    exposeClientVariant(FLAG, isBookingShortFormVariant)
    expect(calls.filter((c) => c.sendEvent)).toHaveLength(0)
  })

  it("waits for PostHog when it is not there yet, then exposes", () => {
    vi.useFakeTimers()
    try {
      exposeClientVariant(FLAG, isBookingShortFormVariant)
      const { calls } = loadPostHog({ [FLAG]: "short" })
      expect(calls).toHaveLength(0)
      vi.advanceTimersByTime(1500)
      expect(calls.filter((c) => c.sendEvent)).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it("QA override shows the variant and sends no exposure", () => {
    const { calls } = loadPostHog({ [FLAG]: "control" })
    setUrl(`?fr_exp=${FLAG}:short`)
    expect(readClientVariant(FLAG, isBookingShortFormVariant)).toBe("short")
    exposeClientVariant(FLAG, isBookingShortFormVariant)
    expect(calls.filter((c) => c.sendEvent)).toHaveLength(0)
    // Kept for the rest of the tab session, even once the param is gone.
    setUrl("")
    expect(forcedVariant(FLAG, isBookingShortFormVariant)).toBe("short")
    setUrl("?fr_exp=off")
    expect(forcedVariant(FLAG, isBookingShortFormVariant)).toBeNull()
  })

  it("each test accepts only its own arms", () => {
    expect(isBookingShortFormVariant("short")).toBe(true)
    expect(isBookingShortFormVariant("talk")).toBe(false)
    expect(isStickyCtaLineVariant("talk")).toBe(true)
    expect(isStickyCtaLineVariant("thirty")).toBe(false)
    expect(isHomeHeroCtaVariant("thirty")).toBe(true)
    expect(isHomeHeroCtaVariant("short")).toBe(false)
    for (const check of [isBookingShortFormVariant, isStickyCtaLineVariant, isHomeHeroCtaVariant]) {
      expect(check("control")).toBe(true)
      expect(check(true)).toBe(false)
      expect(check(undefined)).toBe(false)
    }
  })
})
