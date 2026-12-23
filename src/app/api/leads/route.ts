import { NextResponse } from "next/server"
import { notifySlack, pushToMonday, type LeadPayload } from "@/lib/leadNotify"
import { isFreeMail, WORK_EMAIL_MESSAGE } from "@/lib/freeMail"

export const runtime = "nodejs"
export const maxDuration = 30

/**
 * Lead-capture endpoint for the CRO intake/discovery forms.
 *
 * Sinks (Slack guaranteed, monday best-effort) live in @/lib/leadNotify so the
 * contact form can reuse them. Slack always receives the full payload.
 */

interface LeadRequest extends LeadPayload {
  /** Spam honeypot — must be empty */
  website?: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Forms that may take a personal email: not enquiries, just a result sent back. */
const FREE_MAIL_OK_SOURCES = new Set(["ai-readiness-blueprint"])

export async function POST(req: Request) {
  let p: LeadRequest
  try {
    p = (await req.json()) as LeadRequest
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 })
  }

  // Honeypot: silently accept bots without doing anything. `spam: true` tells
  // the client to skip conversion tracking, so a trapped bot is never counted
  // as a lead in Google Ads, GA4 or OpenAI Ads.
  if (p.website && p.website.trim()) {
    return NextResponse.json({ ok: true, spam: true })
  }

  const name = (p.name ?? "").trim()
  const email = (p.email ?? "").trim()
  if (!name) return NextResponse.json({ ok: false, error: "Name is required." }, { status: 400 })
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, error: "A valid email is required." }, { status: 400 })
  }
  // Every enquiry form asks for a work email and checks it before submit too.
  // The readiness quiz only emails a blueprint back, so it stays open to anyone.
  if (!FREE_MAIL_OK_SOURCES.has(p.source ?? "") && isFreeMail(email)) {
    return NextResponse.json({ ok: false, error: WORK_EMAIL_MESSAGE }, { status: 400 })
  }

  const clean: LeadPayload = {
    name,
    email,
    company: p.company,
    source: p.source,
    // Cloudflare's edge geolocation drives the regional CRM routing.
    country: req.headers.get("cf-ipcountry") ?? p.country,
    fields: p.fields,
  }
  // monday is the primary structured sink; Slack only fires when the monday
  // push fails, so a lead is never lost but the channel isn't double-fed.
  const mondayItemId = await pushToMonday(clean)
  const slackOk = mondayItemId ? false : await notifySlack(clean)

  if (!slackOk && !mondayItemId) {
    return NextResponse.json(
      { ok: false, error: "Lead could not be recorded. Please email us directly." },
      { status: 502 },
    )
  }

  return NextResponse.json({ ok: true, mondayItemId: mondayItemId ?? undefined })
}
