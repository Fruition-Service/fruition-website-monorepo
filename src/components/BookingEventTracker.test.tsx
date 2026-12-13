// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import BookingEventTracker from "@/components/BookingEventTracker"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null
let container: HTMLElement | null = null

function mount() {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root!.render(<BookingEventTracker />))
}

function post(origin: string, event: string) {
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { origin, data: { event } }))
  })
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
  delete (window as { clarity?: unknown }).clarity
  delete window.oaiq
})

function postData(origin: string, data: unknown) {
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { origin, data }))
  })
}

describe("BookingEventTracker", () => {
  it("fires the Clarity enquiry_submitted event on a completed Calendly booking", () => {
    const clarity = vi.fn()
    ;(window as unknown as { clarity: unknown }).clarity = clarity
    mount()
    post("https://calendly.com", "calendly.event_scheduled")
    expect(clarity).toHaveBeenCalledWith("event", "enquiry_submitted")
    expect(clarity).toHaveBeenCalledWith("set", "form_source", "calendly_booking")
  })

  it("pushes a calendly_booking_scheduled event to the GTM dataLayer, once per booking", () => {
    window.dataLayer = []
    mount()
    post("https://evil.example", "calendly.event_scheduled")
    post("https://calendly.com", "calendly.date_and_time_selected")
    expect(window.dataLayer).toHaveLength(0)
    post("https://calendly.com", "calendly.event_scheduled")
    expect(window.dataLayer).toEqual([
      { event: "calendly_booking_scheduled", page_path: window.location.pathname },
    ])
    delete window.dataLayer
  })

  it("ignores other Calendly events and other origins", () => {
    const clarity = vi.fn()
    ;(window as unknown as { clarity: unknown }).clarity = clarity
    mount()
    post("https://calendly.com", "calendly.date_and_time_selected")
    post("https://evil.example", "calendly.event_scheduled")
    expect(clarity).not.toHaveBeenCalled()
  })

  it("does nothing when Clarity is not loaded", () => {
    mount()
    expect(() => post("https://calendly.com", "calendly.event_scheduled")).not.toThrow()
  })

  it("sends appointment_scheduled with the invitee URI as event_id", () => {
    const oaiq = vi.fn()
    window.oaiq = oaiq
    mount()
    const invitee = "https://api.calendly.com/scheduled_events/E1/invitees/I1"
    postData("https://calendly.com", {
      event: "calendly.event_scheduled",
      payload: { invitee: { uri: invitee }, event: { uri: "https://api.calendly.com/scheduled_events/E1" } },
    })
    expect(oaiq).toHaveBeenCalledTimes(1)
    expect(oaiq).toHaveBeenCalledWith(
      "measure",
      "appointment_scheduled",
      { type: "customer_action" },
      { event_id: `calendly:${invitee}` },
    )
  })

  it("sends nothing to OpenAI for another origin or a different Calendly event", () => {
    const oaiq = vi.fn()
    window.oaiq = oaiq
    mount()
    postData("https://evil.example", { event: "calendly.event_scheduled", payload: {} })
    postData("https://calendly.com", { event: "calendly.date_and_time_selected" })
    expect(oaiq).not.toHaveBeenCalled()
  })
})
