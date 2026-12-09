/**
 * The short booking form A/B test (flag `booking-short-form`, started 2026-12).
 *
 * Question: do more visitors finish booking if the details step asks for less
 * up front? Step 2 of the in-page booking card today asks for name, email and
 * company, then the platform chips and a message, with title, phone and team
 * size behind a toggle.
 *
 *   control  the step as it is. A platform must be picked to continue.
 *   short    name, email and company only. The platform chips, the message and
 *            the title, phone and team size sit behind the existing "+ Add
 *            details (optional)" toggle, and no platform is needed to continue.
 *
 * The toggle is already in the step, so the form opens at the same height for
 * the visitor who does not use it and nothing moves under them. Exposure is
 * recorded in both arms when step 2 first renders. Primary metric:
 * `booking_scheduled`. Mid-funnel metric: `booking_details_submitted`.
 */
import { exposeClientVariant } from "./clientFlag"

export const BOOKING_SHORT_FORM_FLAG = "booking-short-form"

export type BookingShortFormVariant = "control" | "short"

export function isBookingShortFormVariant(value: unknown): value is BookingShortFormVariant {
  return value === "control" || value === "short"
}

/** Call when the details step renders. */
export function exposeBookingShortForm(): void {
  exposeClientVariant(BOOKING_SHORT_FORM_FLAG, isBookingShortFormVariant)
}
