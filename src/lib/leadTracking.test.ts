import { afterEach, describe, expect, it, vi } from "vitest"
import { trackLead } from "./leadTracking"

describe("trackLead", () => {
  afterEach(() => {
    delete window.dataLayer
    delete window.clarity
    delete window.oaiq
    delete window.posthog
  })

  it("sends PostHog lead_submitted with the form source", () => {
    window.dataLayer = []
    const capture = vi.fn()
    window.posthog = { capture } as unknown as typeof window.posthog
    trackLead("cro-audit")
    expect(capture).toHaveBeenCalledWith("lead_submitted", {
      form_source: "cro-audit",
      page_path: window.location.pathname,
    })
  })

  it("pushes generate_lead with the form source", () => {
    window.dataLayer = []
    trackLead("cro-audit")
    expect(window.dataLayer).toEqual([
      { event: "generate_lead", form_source: "cro-audit", page_path: window.location.pathname },
    ])
  })

  it("creates the dataLayer when GTM has not loaded yet", () => {
    delete window.dataLayer
    trackLead(undefined)
    expect(window.dataLayer?.[0]).toMatchObject({ event: "generate_lead", form_source: "unknown" })
  })

  it("tags the Clarity recording with enquiry_submitted once", () => {
    window.dataLayer = []
    const clarity = vi.fn()
    window.clarity = clarity
    trackLead("cro-audit")
    expect(clarity).toHaveBeenCalledWith("set", "form_source", "cro-audit")
    expect(clarity.mock.calls.filter((c) => c[0] === "event")).toEqual([["event", "enquiry_submitted"]])
    expect(window.dataLayer).toHaveLength(1)
  })

  it("still pushes generate_lead when Clarity is absent", () => {
    window.dataLayer = []
    trackLead("cro-audit")
    expect(window.dataLayer).toHaveLength(1)
  })

  it("sends the OpenAI Ads lead_created conversion once", () => {
    window.dataLayer = []
    const oaiq = vi.fn()
    window.oaiq = oaiq
    trackLead("cro-audit")
    expect(oaiq).toHaveBeenCalledTimes(1)
    const [cmd, ev, data, opts] = oaiq.mock.calls[0]
    expect([cmd, ev, data]).toEqual(["measure", "lead_created", { type: "customer_action" }])
    expect(opts.event_id).toEqual(expect.any(String))
    expect(opts.event_id.length).toBeGreaterThan(0)
  })

  it("gives each accepted lead its own event_id", () => {
    window.dataLayer = []
    const oaiq = vi.fn()
    window.oaiq = oaiq
    trackLead("cro-audit")
    trackLead("cro-audit")
    const ids = oaiq.mock.calls.map((c) => c[3].event_id)
    expect(ids).toHaveLength(2)
    expect(ids[0]).not.toEqual(ids[1])
  })

  it("skips OpenAI when the pixel is absent (consent declined)", () => {
    window.dataLayer = []
    expect(() => trackLead("cro-audit")).not.toThrow()
    expect(window.dataLayer).toHaveLength(1)
  })
})
