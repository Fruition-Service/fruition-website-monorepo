import { describe, expect, it } from "vitest"
import { isSiteTestVariant, SITE_TEST_FLAGS, vcCtaTest } from "./siteTests"

describe("site tests", () => {
  it("accepts only the two arms", () => {
    expect(isSiteTestVariant("control")).toBe(true)
    expect(isSiteTestVariant("test")).toBe(true)
    expect(isSiteTestVariant("variant")).toBe(false)
    expect(isSiteTestVariant(true)).toBe(false)
  })

  it("has fifteen unique flags", () => {
    expect(SITE_TEST_FLAGS).toHaveLength(15)
    expect(new Set(SITE_TEST_FLAGS).size).toBe(15)
  })

  it("leaves the home hero to its existing test", () => {
    expect(vcCtaTest("/", "hero")).toBeUndefined()
    expect(vcCtaTest("/", "closing")?.flag).toBe("home-closing-cta")
    expect(vcCtaTest("/", "audit")?.flag).toBe("home-audit-cta")
  })

  it("places each page test on its own slot only", () => {
    expect(vcCtaTest("/implementation-packages", "audit")?.flag).toBe("pricing-audit-cta")
    expect(vcCtaTest("/implementation-packages", "hero")).toBeUndefined()
    expect(vcCtaTest("/licence-procurement", "hero")?.flag).toBe("licence-hero-cta")
    expect(vcCtaTest("/licence-procurement", "audit")).toBeUndefined()
    expect(vcCtaTest("/customer-testimonials", "closing")?.flag).toBe("stories-cta")
    expect(vcCtaTest("/monday-for-retail", "hero")?.flag).toBe("industry-hero-cta")
    expect(vcCtaTest("/monday-for-retail", "closing")).toBeUndefined()
    expect(vcCtaTest("/monday-partner-uk", "hero")?.flag).toBe("region-hero-cta")
    expect(vcCtaTest("/about-us", "hero")).toBeUndefined()
  })
})
