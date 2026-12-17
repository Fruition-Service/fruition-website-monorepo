/**
 * The home case study video A/B test (flag `home-case-video`, started 2026-12).
 *
 * Question: does a customer video right under the home hero get more visitors
 * to book or send a lead?
 *
 *   control  the home page as it is.
 *   video    the Star Aviation monday CRM video section right under the hero.
 *
 * The flag is a 50/50 multivariate PostHog flag; posthog-js keeps a visitor in
 * the same arm on every visit (sticky by distinct id). The page stays static:
 * the section is rendered on the server and only shown on the client. Exposure
 * is recorded in both arms once the slot under the hero scrolls into view.
 * Primary metric: `booking_scheduled`; secondary: `lead_submitted`.
 */
import { exposeClientVariant } from "./clientFlag"

export const HOME_CASE_VIDEO_FLAG = "home-case-video"

export type HomeCaseVideoVariant = "control" | "video"

/** Marks the slot so the exposure observer can find it. */
export const HOME_CASE_VIDEO_MARK = "home-case-video"

export function isHomeCaseVideoVariant(value: unknown): value is HomeCaseVideoVariant {
  return value === "control" || value === "video"
}

/** Call when the slot under the hero is on screen. */
export function exposeHomeCaseVideo(): void {
  exposeClientVariant(HOME_CASE_VIDEO_FLAG, isHomeCaseVideoVariant)
}
