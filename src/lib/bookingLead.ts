import { buildBookingUrl, consultantFor, type Consultant } from "@/lib/consultants"
import { REGION_BOOKING, SERVICE_CHOICES } from "@/lib/regionBooking"
import { detectRegion, type LeadPayload, type LeadRegion } from "@/lib/leadNotify"
import { deskFor } from "@/lib/bookingDesks"

/**
 * The lead-first half of the booking flow, shared by /api/scheduling/lead (a
 * person at the booking card) and the MCP book_call tool (an AI agent).
 *
 * It decides the region and the consultant, builds the lead for the ILE board
 * and the Calendly link for the chosen slot with the person's details filled
 * in. It records nothing itself: callers hand `lead` to pushSchedulerLead, when
 * it suits them (the route defers it so the calendar opens at once).
 */

export const BOOKING_REGIONS: LeadRegion[] = ["APAC", "SEA", "IND", "NA", "UK"]

export interface BookingLeadInput {
  name: string
  email: string
  company?: string
  /** Job title: ILE Title column, and the free-text answer on Calendly */
  title?: string
  phone?: string
  /** Every service picked: ILE Service Interest dropdown */
  services?: string[]
  notes?: string
  /** "How many people would use it?": extra line in the Message column */
  teamSize?: string
  /** The person's IANA timezone, "UTC" when unknown */
  timezone: string
  /** UTC ISO start of the slot picked */
  start?: string
  /** The region the slots were fetched for, pinned by the caller */
  region?: LeadRegion
  /** Consultant.key of whoever's calendar owns the slot (pooled regions) */
  host?: string
  /** A fixed desk (bookingDesks.ts key): one consultant, whatever the region */
  desk?: string
  /** Same-origin site path the person started from, already checked */
  sourcePage?: string
  /** What the ILE utm_source column shows; defaults to the page, then "scheduler" */
  source?: string
  /** ISO 3166-1 alpha-2 country, drives region detection */
  country?: string
}

export interface PreparedBooking {
  region: LeadRegion
  consultant: Consultant
  /** The Calendly page for the slot, details prefilled */
  bookingUrl: string
  /** Ready for pushSchedulerLead */
  lead: LeadPayload
}

/** The region a booking goes to: a desk, then an explicit valid choice, then detection. */
export function resolveBookingRegion(i: {
  region?: string
  desk?: string
  country?: string
  timezone?: string
  email?: string
}): LeadRegion {
  const desk = deskFor(i.desk)
  if (desk) return desk.region
  if (i.region && BOOKING_REGIONS.includes(i.region as LeadRegion)) return i.region as LeadRegion
  return detectRegion({ country: i.country, timezone: i.timezone, email: i.email })
}

/** Region, owner, lead and prefilled Calendly link, or the reason the booking can't go ahead. */
export function prepareBookingLead(i: BookingLeadInput): PreparedBooking | { error: string } {
  const desk = deskFor(i.desk)
  const region = resolveBookingRegion(i)
  const consultant = desk ? desk.consultant : consultantFor(region, i.host)
  const target = desk ? desk.booking : REGION_BOOKING[region]
  const company = (i.company ?? "").trim()

  // Some event types reject a booking without a company name, so don't send
  // anyone to them empty-handed.
  if (target.companyRequired && !company) return { error: "Company is required." }

  // Only a slot in the future: a stale or bogus value would deep-link Calendly
  // to a time that isn't bookable.
  const startMs = i.start ? Date.parse(i.start) : NaN
  const startUtc = !Number.isNaN(startMs) && startMs > Date.now() ? new Date(startMs).toISOString() : undefined

  const title = (i.title ?? "").trim()
  const phone = (i.phone ?? "").trim()
  const notes = (i.notes ?? "").trim()
  // Capped and de-duplicated: these become monday labels and Calendly answers.
  const services = [...new Set((i.services ?? []).map((s) => s.trim()).filter((s) => s && s.length <= 60))].slice(0, 12)

  const fields: Record<string, string> = {}
  if (phone) fields["Phone"] = phone
  if (title) fields["Title"] = title
  // Comma-joined: leadNotify splits it back into one dropdown label per pick.
  if (services.length > 0) fields["Service"] = services.join(", ")
  if (notes) fields["Message"] = notes
  if (i.teamSize?.trim()) fields["Team size"] = i.teamSize.trim()
  fields["Booking with"] = consultant.name

  const lead: LeadPayload = {
    name: i.name,
    email: i.email,
    company: company || undefined,
    source: i.source ?? i.sourcePage ?? "scheduler",
    country: i.country,
    timezone: i.timezone,
    // Pin the desk *and* the person to whoever's calendar they booked against,
    // so Region and Owner name whoever will be on the call.
    region,
    ownerId: consultant.mondayUserId,
    meetingStart: startUtc,
    meetingTz: i.timezone,
    fields,
  }

  // The regional event types have no "job title" question, so the title rides
  // along in the free-text box rather than being dropped.
  const bookingUrl = buildBookingUrl(target, {
    name: i.name,
    email: i.email,
    company,
    title,
    phone: phone || undefined,
    message: [title ? `Title: ${title}` : "", services.join(", "), notes].filter(Boolean).join(" — "),
    // Only exact choices: Calendly rejects a multi-select answer that isn't
    // one of its own options, and our picker also offers "Other".
    services: services.filter((s) => SERVICE_CHOICES.has(s)),
    sourcePage: i.sourcePage,
    startUtc,
    // The person's timezone decides how the slot is written into the link.
    viewerTimezone: i.timezone,
  })

  return { region, consultant, bookingUrl, lead }
}
