import { describe, expect, it } from "vitest"
import { withLandingPageLayout } from "./landingPage"
import { html as au } from "@/app/au/monday-partner/content"
import { html as uk } from "@/app/uk/monday-partner/content"
import { html as us } from "@/app/us/monday-partner/content"

describe("Implementation packages on the monday-partner ad pages", () => {
  for (const [region, page] of [
    ["au", au],
    ["uk", uk],
    ["us", us],
  ] as const) {
    it(`${region}: sits straight after Client proof, with the three tiers`, () => {
      const out = withLandingPageLayout(page)
      const proof = out.indexOf('id="reviews"')
      const pkgs = out.search(/<section[^>]*id="packages"/)
      const deliver = out.indexOf('<p class="k">What we deliver</p>')
      expect(proof).toBeGreaterThan(0)
      expect(pkgs).toBeGreaterThan(proof)
      expect(deliver).toBeGreaterThan(pkgs)
      // Nothing between the Client proof band and the packages.
      expect(out.slice(proof, pkgs).match(/<section\b/g) ?? []).toHaveLength(0)

      const section = out.slice(pkgs, out.indexOf("</section>", pkgs))
      expect(section).toContain('<h2 class="sec">Implementation packages</h2>')
      for (const text of [
        "Training &amp; Optimisation",
        "A$1,250",
        "Lock-Step",
        "A$4,500",
        "Monthly Support",
        "A$550",
        "A$2,500",
        "A$9,000",
        "pdel-remote",
        "pdel-onsite",
        "See more on this package",
      ]) {
        expect(section).toContain(text)
      }
      expect(section.match(/<details class="pmore">/g) ?? []).toHaveLength(3)
      for (const gone of ["Deployed Engineer", "Quick Start", "US$999"]) {
        expect(section).not.toContain(gone)
      }
      expect(section).not.toMatch(/\bboards\b/i)
      // Orphaned page: the section only links to the page's own form.
      expect([...section.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(["#lead", "#lead", "#lead"])
    })
  }
})
