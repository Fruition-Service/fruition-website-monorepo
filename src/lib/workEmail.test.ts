import { describe, expect, it } from "vitest"
import { isFreeEmail, WORK_EMAIL_SOURCES } from "./workEmail"
import { withLandingPageTracking } from "./landingPage"
import { html as usPartner } from "@/app/us/monday-partner/content"

describe("work email filter", () => {
  it("blocks free mailboxes and passes company domains", () => {
    expect(isFreeEmail("a@Gmail.com")).toBe(true)
    expect(isFreeEmail("a@yahoo.co.uk")).toBe(true)
    expect(isFreeEmail("a@hotmail.com")).toBe(true)
    expect(isFreeEmail("a@acme.com")).toBe(false)
  })
  it("covers the six rebuilt pages", () => {
    expect(WORK_EMAIL_SOURCES.size).toBe(6)
  })
})

describe("rebuilt ad page", () => {
  const out = withLandingPageTracking(usPartner, { source: "adwords-lp-us-monday-partner", region: "NA" })
  it("has the simplified form", () => {
    expect(out).not.toContain('name="company"')
    expect(out).not.toContain('name="need"')
    expect(out).toContain("data-work-email")
    expect(out).toContain("data-book-redirect")
  })
  it("shows both partner badges and wires the A/B test", () => {
    expect(out).toContain("/images/partner-platinum.png")
    expect(out).toContain("/images/partner-advanced-delivery.png")
    expect(out).toContain("data-ab-b=")
    expect(out).toContain("ab_variant")
  })
})
