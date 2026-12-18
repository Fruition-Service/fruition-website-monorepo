import { NextResponse } from "next/server"
import { submitContact } from "@/lib/contactSubmit"
import { isFreeMail, WORK_EMAIL_MESSAGE } from "@/lib/freeMail"

export const runtime = "nodejs"
export const maxDuration = 30

/**
 * Contact-form endpoint. Primary action is an email to contact@fruitionservices.io
 * via Resend (the send must succeed). The lead also lands as a structured item
 * on the monday Website Leads board, with Slack as the fallback sink.
 *
 * Env:
 *   RESEND_API_KEY   — Resend API key
 *   CONTACT_TO       (optional) — recipient, defaults to contact@fruitionservices.io
 *   CONTACT_FROM     (optional) — verified Resend sender, defaults to website@fruitionservices.io
 *   plus SLACK_* / MONDAY_* used by @/lib/leadNotify
 */

interface ContactRequest {
  firstName?: string
  lastName?: string
  email?: string
  company?: string
  phone?: string
  message?: string
  service?: string
  /** Which form/page the lead came from, defaults to "contact-us" */
  source?: string
  /** Spam honeypot — must be empty */
  website?: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(req: Request) {
  let p: ContactRequest
  try {
    p = (await req.json()) as ContactRequest
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 })
  }

  // Honeypot — silently accept bots.
  if (p.website && p.website.trim()) {
    return NextResponse.json({ ok: true })
  }

  const firstName = (p.firstName ?? "").trim()
  const lastName = (p.lastName ?? "").trim()
  const email = (p.email ?? "").trim()
  const phone = (p.phone ?? "").trim()
  const message = (p.message ?? "").trim()
  const service = (p.service ?? "").trim()
  const company = (p.company ?? "").trim()
  const source = (p.source ?? "").trim() || "contact-us"
  const name = [firstName, lastName].filter(Boolean).join(" ")

  if (!firstName) return NextResponse.json({ ok: false, error: "First name is required." }, { status: 400 })
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, error: "A valid email is required." }, { status: 400 })
  }
  if (isFreeMail(email)) {
    return NextResponse.json({ ok: false, error: WORK_EMAIL_MESSAGE }, { status: 400 })
  }
  if (!message) return NextResponse.json({ ok: false, error: "A message is required." }, { status: 400 })

  const delivered = await submitContact({
    name,
    email,
    company,
    phone,
    message,
    service,
    source,
    // Cloudflare's edge geolocation drives the regional CRM routing.
    country: req.headers.get("cf-ipcountry") ?? undefined,
  })

  if (delivered) {
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json(
    { ok: false, error: "We couldn't send your message. Please email us directly." },
    { status: 500 },
  )
}
