/**
 * OpenAI Ads (ChatGPT ads) measurement pixel, `oaiq`. The pixel id is public:
 * it ships in every page's HTML, like the Clarity and PostHog ids.
 *
 * Two conversion events are sent, both with the `customer_action` data shape:
 *
 * - `appointment_scheduled` on a completed Calendly booking
 *   (`calendly.event_scheduled` postMessage from calendly.com);
 * - `lead_created` once /api/leads has accepted a lead form (the same moment
 *   `trackLead()` pushes `generate_lead`, never on a bare submit).
 *
 * The SDK reads the `oppref` click reference off the landing URL by itself, so
 * no page_viewed event is needed for attribution.
 *
 * Consent: every loader honours the fruition-visitor-consent "declined" gate,
 * keep in sync with src/components/CookieNotice.tsx. When the visitor declined,
 * `window.oaiq` never exists and every measure call below is a no-op.
 */

export const OAIQ_PIXEL_ID = "RNJ1b2hooXBRHiYSWb3K6h"
const OAIQ_SDK_URL = "https://bzrcdn.openai.com/sdk/oaiq.min.js"

export type OpenAiConversion = "appointment_scheduled" | "lead_created"

/** A fresh id for one conversion. OpenAI keeps the first event per pixel, event name and event_id and drops later duplicates. */
export function newConversionId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (c && typeof c.randomUUID === "function") return c.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

/**
 * The dedup key for a Calendly booking: the invitee URI is unique per booking,
 * with the scheduled-event URI as fallback. Returns undefined when the payload
 * has neither, so the caller falls back to a fresh id.
 */
export function calendlyBookingEventId(data: unknown): string | undefined {
  const payload = (data as { payload?: { invitee?: { uri?: unknown }; event?: { uri?: unknown } } } | null)?.payload
  const invitee = payload?.invitee?.uri
  if (typeof invitee === "string" && invitee) return `calendly:${invitee}`
  const event = payload?.event?.uri
  if (typeof event === "string" && event) return `calendly:${event}`
  return undefined
}

/** Stub + async SDK + init. Stubbing the queue first means no early call drops. */
const BASE = `!(function(o,a,i,q){if(o.oaiq)return;var n=o.oaiq=function(){n.queue.push(arguments)};n.queue=[];var s=a.createElement(i);s.async=!0;s.src=q;var e=a.getElementsByTagName(i)[0];e.parentNode.insertBefore(s,e)}(window,document,"script","${OAIQ_SDK_URL}"));
oaiq("init", { pixelId: "${OAIQ_PIXEL_ID}" });`

/** Root layout loader, run from the deferred analytics bootstrap in layout.tsx. */
export const OAIQ_LOADER = `(function(){try{if(window.localStorage.getItem("fruition-visitor-consent")==="declined")return;}catch(e){}
${BASE}
})();`

/**
 * Head snippet for the ad landing pages, which bypass the root layout and have
 * no React. Loads the pixel behind the consent gate (not deferred: these pages
 * exist to convert ad clicks) and sends `appointment_scheduled` for a Calendly
 * booking. Their lead form script calls `window.fruitionOpenAiLead()` for
 * `lead_created` once the lead is accepted.
 */
export const OAIQ_LANDING_HEAD = `<script>(function(){
function nid(){try{if(window.crypto&&typeof window.crypto.randomUUID==="function")return window.crypto.randomUUID();}catch(e){}return Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);}
function m(ev,id){try{if(typeof window.oaiq==="function")window.oaiq("measure",ev,{type:"customer_action"},{event_id:id||nid()});}catch(e){}}
window.fruitionOpenAiLead=function(){m("lead_created");};
window.addEventListener("message",function(e){if(e.origin!=="https://calendly.com")return;if(!e.data||e.data.event!=="calendly.event_scheduled")return;var p=e.data.payload||{};var u=(p.invitee&&p.invitee.uri)||(p.event&&p.event.uri);m("appointment_scheduled",u?"calendly:"+u:null);});
try{if(window.localStorage.getItem("fruition-visitor-consent")==="declined")return;}catch(e){}
${BASE}
})();</script>`

declare global {
  interface Window {
    oaiq?: (...args: unknown[]) => void
  }
}

/**
 * Sends one OpenAI conversion. No-op when the pixel is absent (consent declined,
 * SSR). `eventId` dedups a repeat of the same conversion; a fresh id is used when
 * the caller has none.
 */
export function trackOpenAiConversion(event: OpenAiConversion, eventId?: string): void {
  if (typeof window === "undefined" || typeof window.oaiq !== "function") return
  try {
    window.oaiq("measure", event, { type: "customer_action" }, { event_id: eventId ?? newConversionId() })
  } catch {
    // Analytics must never break a form or a booking.
  }
}
