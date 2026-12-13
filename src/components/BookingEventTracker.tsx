"use client"

import { useEffect } from "react"
import { trackClarityEnquiry } from "@/lib/clarity"
import { trackRyzeLead } from "@/lib/ryzePixel"
import { calendlyBookingEventId, trackOpenAiConversion } from "@/lib/openaiPixel"

/**
 * Records a completed Calendly booking as a `booking_scheduled` PostHog event,
 * a Ryze `lead` event and an OpenAI Ads `appointment_scheduled` conversion.
 *
 * Calendly's inline embed reports bookings to the host page via postMessage
 * (`calendly.event_scheduled`). It pushes a `calendly_booking_scheduled`
 * event onto the GTM dataLayer, which is what the Google Ads and GA4 booking
 * conversion tags should trigger on (a listener inside GTM missed bookings);
 * this also gives PostHog the same signal so funnels and replays can
 * end on a real booking rather than on a CTA click. Ryze gets it through its
 * pre-load queue (window.ryzeq), so a booking made before px.js has loaded is
 * still sent. The ad landing pages have no React and send the same Ryze event
 * from RYZE_LANDING_HEAD in src/lib/ryzePixel.ts.
 *
 * Renders nothing. Mounted once in the root layout.
 */
export default function BookingEventTracker() {
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (!/(^|\.)calendly\.com$/.test(new URL(e.origin, location.href).hostname)) return
      const data = e.data as { event?: string } | null
      if (data?.event !== "calendly.event_scheduled") return
      try {
        // GTM trigger for the Google Ads and GA4 booking conversions: a plain
        // custom event, so it does not depend on a listener living inside GTM.
        window.dataLayer = window.dataLayer ?? []
        window.dataLayer.push({
          event: "calendly_booking_scheduled",
          page_path: window.location.pathname,
        })
      } catch {
        // Analytics must never break the booking flow.
      }
      try {
        window.posthog?.capture("booking_scheduled", { page_path: window.location.pathname })
      } catch {
        // Analytics must never break the booking flow.
      }
      try {
        trackRyzeLead()
      } catch {
        // Same rule for Ryze.
      }
      trackOpenAiConversion("appointment_scheduled", calendlyBookingEventId(e.data))
      // A booking is an enquiry: tag the Clarity recording like a lead form does.
      trackClarityEnquiry("calendly_booking")
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

  return null
}
