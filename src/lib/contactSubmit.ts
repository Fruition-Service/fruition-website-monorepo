import { Resend } from "resend"
import { notifySlack, pushToMonday } from "@/lib/leadNotify"

/**
 * The delivery half of the contact form, shared by /api/contact (a person at
 * the browser) and the MCP send_enquiry tool (an AI agent). Callers do their
 * own validation and bot checks, then hand over clean values.
 *
 * The primary action is an email to the contact inbox via Resend. The lead is
 * also mirrored to the monday lead pipeline, with Slack as the fallback sink.
 * A submission counts as delivered if ANY sink succeeds, so a lead is never
 * lost just because one channel is down.
 *
 * Env:
 *   RESEND_API_KEY   Resend API key
 *   CONTACT_TO       (optional) recipient, defaults to contact@fruitionservices.io
 *   CONTACT_FROM     (optional) verified Resend sender, defaults to website@fruitionservices.io
 *   plus SLACK_* / MONDAY_* used by @/lib/leadNotify
 */

const TO = process.env.CONTACT_TO || "contact@fruitionservices.io"
const FROM = process.env.CONTACT_FROM || "Fruition Website <website@fruitionservices.io>"

// The separator the contact email subject has always used, built from its code
// point so the subject stays exactly as the team's inbox rules know it.
const SUBJECT_SEP = String.fromCharCode(0x2014)

export interface ContactSubmission {
  /** Full name as it should read on the lead */
  name: string
  email: string
  company: string
  phone: string
  message: string
  service: string
  /** Which form or channel the lead came from */
  source: string
  /** ISO 3166-1 alpha-2 visitor country (Cloudflare's cf-ipcountry), drives regional routing */
  country?: string
  /** IANA timezone, for regional routing when there is no country */
  timezone?: string
  /** When set, the notification email carries a Source row with this text */
  emailSource?: string
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
}

/** True when at least one channel (email, monday, Slack) took the submission. */
export async function submitContact(s: ContactSubmission): Promise<boolean> {
  const { name, email, company, phone, message, service, source } = s

  const rows: [string, string][] = [
    ["Name", name],
    ["Email", email],
    ["Company", company],
    ["Phone", phone],
    ["Service", service],
    ["Source", s.emailSource ?? ""],
  ]
  const text =
    rows
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n") + `\n\nMessage:\n${message}`
  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#10003a;line-height:1.5">
      <h2 style="margin:0 0 16px;font-size:18px">New contact form submission</h2>
      <table style="border-collapse:collapse;font-size:14px">
        ${rows
          .filter(([, v]) => v)
          .map(
            ([k, v]) =>
              `<tr><td style="padding:4px 16px 4px 0;color:#686b82">${esc(k)}</td><td style="padding:4px 0"><strong>${esc(v)}</strong></td></tr>`,
          )
          .join("")}
      </table>
      <p style="margin:16px 0 4px;color:#686b82;font-size:14px">Message</p>
      <p style="margin:0;font-size:15px;white-space:pre-wrap">${esc(message)}</p>
    </div>`

  // Email via Resend is best-effort: it only works once the sending domain is
  // verified. The lead is also mirrored to Slack + monday, and the submission
  // counts as delivered if ANY sink succeeds.
  const apiKey = process.env.RESEND_API_KEY
  let emailed = false
  if (!apiKey) {
    console.warn("[contact] RESEND_API_KEY not set, skipping email, relying on Slack/monday.")
  } else {
    const resend = new Resend(apiKey)
    try {
      const { error } = await resend.emails.send({
        from: FROM,
        to: TO,
        replyTo: email,
        subject: `New contact${service ? ` ${SUBJECT_SEP} ${service}` : ""} from ${name || email}`,
        text,
        html,
      })
      if (error) {
        console.error("[contact] resend error:", error)
      } else {
        emailed = true
      }
    } catch (err) {
      console.error("[contact] resend threw:", err instanceof Error ? err.message : String(err))
    }
  }

  // Mirror into the lead pipeline: monday is the primary structured sink;
  // Slack only fires when the monday push fails, so a lead is never lost but
  // the channel isn't double-fed.
  const fields: Record<string, string> = {}
  if (phone) fields["Phone"] = phone
  if (service) fields["Service"] = service
  if (message) fields["Message"] = message
  const lead = {
    name: name || email,
    email,
    company: company || undefined,
    source,
    country: s.country,
    timezone: s.timezone,
    fields,
  }
  const mondayId = await pushToMonday(lead)
  const slackOk = mondayId ? false : await notifySlack(lead)

  if (emailed || slackOk || mondayId) return true

  console.error("[contact] all delivery channels failed (email, slack, monday).")
  return false
}
