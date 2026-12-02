import { afterEach, describe, expect, it, vi } from "vitest"
import { calendlyBookingEventId, OAIQ_LANDING_HEAD, trackOpenAiConversion } from "./openaiPixel"

afterEach(() => {
  delete window.oaiq
})

describe("trackOpenAiConversion", () => {
  it("sends the event with an event_id in the options argument", () => {
    const oaiq = vi.fn()
    window.oaiq = oaiq
    trackOpenAiConversion("lead_created")
    const [cmd, ev, data, opts] = oaiq.mock.calls[0]
    expect([cmd, ev, data]).toEqual(["measure", "lead_created", { type: "customer_action" }])
    expect(opts.event_id).toEqual(expect.any(String))
  })

  it("uses the event_id it is given", () => {
    const oaiq = vi.fn()
    window.oaiq = oaiq
    trackOpenAiConversion("appointment_scheduled", "calendly:https://api.calendly.com/scheduled_events/E1/invitees/I1")
    expect(oaiq).toHaveBeenCalledWith(
      "measure",
      "appointment_scheduled",
      { type: "customer_action" },
      { event_id: "calendly:https://api.calendly.com/scheduled_events/E1/invitees/I1" },
    )
  })

  it("is a no-op when the pixel is absent", () => {
    expect(() => trackOpenAiConversion("lead_created")).not.toThrow()
  })
})

describe("calendlyBookingEventId", () => {
  it("prefers the invitee URI, one per booking", () => {
    expect(
      calendlyBookingEventId({
        event: "calendly.event_scheduled",
        payload: { invitee: { uri: "https://api.calendly.com/scheduled_events/E1/invitees/I1" }, event: { uri: "https://api.calendly.com/scheduled_events/E1" } },
      }),
    ).toBe("calendly:https://api.calendly.com/scheduled_events/E1/invitees/I1")
  })

  it("falls back to the scheduled-event URI", () => {
    expect(calendlyBookingEventId({ payload: { event: { uri: "https://api.calendly.com/scheduled_events/E1" } } })).toBe(
      "calendly:https://api.calendly.com/scheduled_events/E1",
    )
  })

  it("returns undefined when the payload has no URI", () => {
    expect(calendlyBookingEventId({ event: "calendly.event_scheduled" })).toBeUndefined()
    expect(calendlyBookingEventId(null)).toBeUndefined()
  })
})

describe("OAIQ_LANDING_HEAD", () => {
  it("dedups the Calendly booking by invitee URI and lead by a fresh id", () => {
    expect(OAIQ_LANDING_HEAD).toContain("{event_id:id||nid()}")
    expect(OAIQ_LANDING_HEAD).toContain('m("appointment_scheduled",u?"calendly:"+u:null)')
    expect(OAIQ_LANDING_HEAD).toContain('window.fruitionOpenAiLead=function(){m("lead_created");}')
    expect(OAIQ_LANDING_HEAD).toContain('if(e.origin!=="https://calendly.com")return;')
  })
})
