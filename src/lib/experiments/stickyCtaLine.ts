/**
 * The sticky bar heading A/B test (flag `sticky-cta-line`, started 2026-12).
 *
 * Question: does a plainer line on the floating bottom bar get more clicks?
 *
 *   control  the Site Settings heading, "Ready to scale your workflows?".
 *   talk     "Talk to a consultant".
 *
 * The bar fades in after the visitor scrolls, so the heading is chosen before
 * anyone sees it and nothing visibly changes. Exposure is recorded in both arms
 * the first time the bar shows. Primary metric: `cta_click` with
 * location = sticky.
 */
import { exposeClientVariant } from "./clientFlag"

export const STICKY_CTA_LINE_FLAG = "sticky-cta-line"

export type StickyCtaLineVariant = "control" | "talk"

export const STICKY_CTA_TALK_HEADING = "Talk to a consultant"

export function isStickyCtaLineVariant(value: unknown): value is StickyCtaLineVariant {
  return value === "control" || value === "talk"
}

/** Call when the bar becomes visible. */
export function exposeStickyCtaLine(): void {
  exposeClientVariant(STICKY_CTA_LINE_FLAG, isStickyCtaLineVariant)
}
