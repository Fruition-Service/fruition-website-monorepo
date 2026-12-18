import { after, NextResponse } from "next/server"
import { consultantFor } from "@/lib/consultants"
import { pushSchedulerLead, type LeadRegion } from "@/lib/leadNotify"
import { prepareBookingLead } from "@/lib/bookingLead"
import { isFreeMail, WORK_EMAIL_MESSAGE } from "@/lib/freeMail"

export const runtime = "nodejs"
export const maxDuration = 30

/**
 * Records a consultation enquiry *before* the visitor picks a slot, then hands
 * back the regional consultant's Calendly link with their details prefilled.
 *
 * The ordering is the point. With Calendly's embed alone a lead only exists if
 * the visitor completes a booking — everyone who opens the calendar and leaves
 * is invisible. Capturing here means the CRM sees every enquiry, and the
 * invitee.created webhook later promotes the ones that convert to
 * "Meeting Booked" (see promoteLeadToBooked) rather than creating a duplicate.
 *
 * The booking itself goes to the shared account's regional event type, so it
 * lands on the calendar the whole team can see. Which consultant owns the lead
 * is still decided here, by region — they are on the call, they just aren't the
 * calendar it sits on.
 */

interface LeadRequest {
  /** Full name — the form asks for one field */
  name?: string
  /** Split form of the same thing, kept so older clients keep working */
  firstName?: string
  lastName?: string
  email?: string
  company?: string
  /** Job title — ILE Title column, and prefilled where Calendly asks for it */
  title?: string
  phone?: string
  /** "What should we prepare for?" — every pick, ILE Service Interest dropdown */
  services?: string[]
  /** The single-pick form of the same answer, kept so older clients keep working */
  service?: string
  notes?: string
  /** "How many people would use it?" — extra line in the Message column */
  teamSize?: string
  timezone?: string
  /** UTC ISO start of the slot picked on our own calendar */
  start?: string
  /**
   * The region the slots were fetched for. Deriving it again here from
   * different inputs is how the old flow offered APAC slots and then booked
   * against SEA, so the client pins it.
   */
  region?: LeadRegion
  /**
   * Which consultant in the region's pool owns the chosen slot (Consultant.key).
   * Regions with one consultant ignore it; SEA pools two, so without it an
   * overflow slot would be booked against the wrong calendar.
   */
  host?: string
  /** A fixed desk (bookingDesks.ts key): one consultant, whatever the region. */
  desk?: string
  /** Site path the visitor started from, e.g. "/monday-crm-consulting" */
  sourcePage?: string
  /** Spam honeypot — must be empty */
  website?: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(req: Request) {
  let p: LeadRequest
  try {
    p = (await req.json()) as LeadRequest
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 })
  }
  // Honeypot: answer as though it worked, record nothing.
  if (p.website && p.website.trim()) {
    return NextResponse.json({ ok: true, bookingUrl: consultantFor("APAC").calendlyUrl })
  }

  const name =
    (p.name ?? "").trim() ||
    [(p.firstName ?? "").trim(), (p.lastName ?? "").trim()].filter(Boolean).join(" ")
  const email = (p.email ?? "").trim()
  const company = (p.company ?? "").trim()
  const timezone = (p.timezone ?? "").trim() || "UTC"
  if (!name) return NextResponse.json({ ok: false, error: "Name is required." }, { status: 400 })
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, error: "A valid email is required." }, { status: 400 })
  }
  if (isFreeMail(email)) {
    return NextResponse.json({ ok: false, error: WORK_EMAIL_MESSAGE }, { status: 400 })
  }

  const country = req.headers.get("cf-ipcountry") ?? undefined
  // Only a same-origin path is accepted: this value is stored and echoed back
  // into Calendly tracking.
  const raw = (p.sourcePage ?? "").trim()
  const sourcePage = raw.startsWith("/") && !raw.startsWith("//") && raw.length <= 200 ? raw : undefined

  const prepared = prepareBookingLead({
    name,
    email,
    company,
    title: p.title,
    phone: p.phone,
    services: (Array.isArray(p.services) ? p.services : [p.service]).filter((s): s is string => typeof s === "string"),
    notes: p.notes,
    teamSize: p.teamSize,
    timezone,
    start: p.start,
    region: p.region,
    host: p.host,
    desk: p.desk,
    sourcePage,
    country,
  })
  if ("error" in prepared) return NextResponse.json({ ok: false, error: prepared.error }, { status: 400 })
  const { region, consultant, bookingUrl, lead } = prepared

  // Straight onto the CRM: the booking flow is not screened by the lead
  // classifier, so nothing here is diverted to Website Enquiries.
  //
  // Still deferred with after(): the monday write is a couple of round trips,
  // and that delay would land squarely between the visitor pressing Continue
  // and the calendar appearing. The lead is recorded just as reliably a moment
  // later. Best-effort throughout: a CRM failure must never cost the visitor
  // their booking.
  after(async () => {
    try {
      await pushSchedulerLead(lead)
    } catch (err) {
      console.warn("[scheduling] lead capture failed:", err instanceof Error ? err.message : String(err))
    }
  })

  return NextResponse.json({
    ok: true,
    region,
    consultant: { key: consultant.key, name: consultant.name, firstName: consultant.firstName },
    bookingUrl,
  })
}
