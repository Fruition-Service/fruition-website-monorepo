/**
 * The home hero button A/B test (flag `home-hero-cta`, started 2026-12).
 *
 * Question: does naming the length of the call get more clicks on the home
 * page's main button?
 *
 *   control  the Sanity label, "Book a discovery call".
 *   thirty   "Book a 30 minute call", swapped in on the client. The Sanity
 *            copy is not edited; with no flag every visitor gets it as is.
 *
 * Both labels are the same length, so the button does not change size. The
 * label can swap a moment after load, when PostHog's flags arrive. Exposure is
 * recorded in both arms once the button is half on screen. Primary metric:
 * `cta_click` on `/` (the button carries data-cta-variant so the site's
 * delegated tracker records it, label and all).
 */
import { exposeClientVariant } from "./clientFlag"

export const HOME_HERO_CTA_FLAG = "home-hero-cta"

export type HomeHeroCtaVariant = "control" | "thirty"

export const HOME_HERO_CTA_THIRTY_LABEL = "Book a 30 minute call"

/** Marks the button so the exposure observer can find it. */
export const HOME_HERO_CTA_MARK = "home-hero-cta"

export function isHomeHeroCtaVariant(value: unknown): value is HomeHeroCtaVariant {
  return value === "control" || value === "thirty"
}

/** Call when the button is half visible. */
export function exposeHomeHeroCta(): void {
  exposeClientVariant(HOME_HERO_CTA_FLAG, isHomeHeroCtaVariant)
}
