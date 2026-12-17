import { describe, expect, it } from "vitest"
import { FAQ_CONTACT_EMAIL, withFaq, withLandingPageLayout } from "./landingPage"
import { extractProof } from "./landingPageProof"
import { adLandingPages } from "./adLandingPages"
import type { LeadRegion } from "./leadNotify"

const routes = adLandingPages()
const pages = routes.map((r) => r.page)
const regionOf = (page: string) => routes.find((r) => r.page === page)!.region as LeadRegion

const shared = [{ quote: "Shared quote", authorName: "Shared Person", authorRole: "COO", company: "Acme" }]

describe("withLandingPageLayout", () => {
  it.each(pages)("%s: hero, then reviews + logos, booking band last", async (page) => {
    const { html } = await import(`@/app/${page}/content`)
    const region = regionOf(page)
    const out = withLandingPageLayout(html, shared, region)

    const hero = out.search(/<(section|header) class="hero"/)
    const proof = out.search(/<section class="lpp\b/)
    const booking = out.search(/<section class="final" id="book">/)
    const footer = out.search(/<footer\b/)

    expect(hero).toBeGreaterThanOrEqual(0)
    expect(proof).toBeGreaterThan(hero)
    // The Star Aviation video: once, between the hero and the proof band.
    const video = out.search(/<section class="lpv[ "][^>]*id="case-study-video">/)
    expect(video).toBeGreaterThan(hero)
    expect(video).toBeLessThan(proof)
    expect(out.match(/class="lpv[ "]/g)).toHaveLength(1)
    expect(out).toContain("7vtrtlfC1Zg")
    if (booking >= 0) {
      expect(booking).toBeGreaterThan(proof)
      expect(booking).toBeLessThan(footer)
      // Nothing but the booking band between it and the footer.
      expect(out.slice(booking + 1, footer).match(/<section\b/g)).toBeNull()
    }

    // The page's own strip and quotes are folded into the band, not duplicated.
    expect(out).not.toContain('<div class="clients">')
    expect(out).not.toContain('<div class="trust">')
    expect(out).not.toContain('<p class="k">Client proof</p>')

    // Same design as the site's Client proof section: no rating tiles under the intro.
    expect(out).not.toContain("lpp-rating")
    // Logos only, no links out of the page from the band.
    // The proof is two sections: the logo wall, then the client quotes.
    const band = out.slice(proof, out.indexOf("</section>", out.indexOf('id="reviews"')))
    expect(band.match(/<img [^>]*alt="[^"]+"/g)?.length ?? 0).toBeGreaterThan(0)
    expect(band.match(/<a [^>]*href="([^"]+)"/g)?.every((a) => a.includes('href="#lead"'))).toBe(true)
    expect(band).toContain("Shared quote")

    // Site section header first (regional title left, description right), then the logos, then the quotes.
    const title = band.indexOf('class="lpp-h2 lpp-logos-h2"')
    const lead = band.indexOf('class="lpp-lead lpp-logos-lead"')
    const logos = band.indexOf('class="lpp-grid"')
    const quotes = band.indexOf(">Client proof<")
    expect(band.replace(/<\/?em>/g, "")).toContain("Trusted by teams across 900+ implementations.")
    expect(title).toBeGreaterThan(0)
    expect(lead).toBeGreaterThan(title)
    expect(logos).toBeGreaterThan(lead)
    expect(quotes).toBeGreaterThan(logos)
  })

  it.each(routes.map((r) => [r.page, r.source, r.region] as const))(
    "%s: page-specific banner, booking copy, closing band and social row",
    async (page, source, region) => {
      const { html } = await import(`@/app/${page}/content`)
      const out = withLandingPageLayout(html, shared, region as LeadRegion, source)
      const audit = out.search(/class="lp-audit-sec\b/)
      const booking = out.search(/<section class="(?:final|close-band)" id="book">/)
      const closing = out.indexOf('class="lp-closing"')
      const footer = out.search(/<footer\b|<div class="foot">/)
      expect(audit).toBeGreaterThan(out.search(/<section class="lpp\b/))
      expect(closing).toBeGreaterThan(booking)
      expect(closing).toBeLessThan(footer)
      expect(out.slice(footer)).toContain('class="lp-soc"')
      if (booking >= 0) {
        const band = out.slice(booking, out.indexOf("</section>", booking))
        expect(band).not.toContain("Ready to get running in days, not months?")
      }
      // Every CTA in the new bands goes back to the lead form (or the phone).
      const bands = out.slice(audit, out.indexOf("</section>", audit)) + out.slice(closing, footer)
      expect(bands.match(/<a [^>]*href="([^"]+)"/g)?.every((a) => /href="(#lead|#book|tel:)/.test(a))).toBe(true)
      // No em or en dashes in the rendered copy (comments, scripts and the Calendly placeholder aside).
      const text = out
        .replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/g, "")
        .replace(/<div class="calendly-box">[\s\S]*?<\/div>/g, "")
      expect(text).not.toMatch(/&mdash;|&ndash;|\u2014|\u2013/)
    },
  )

  it.each(pages)("%s uses the shared Fruition theme, not its own stylesheet", async (page) => {
    const { html } = await import(`@/app/${page}/content`)
    const head = html.slice(0, html.indexOf("</head>"))
    // The theme's tokens carry the brand purple; an agency sheet brings its own :root.
    expect(head).toContain("--brand:#8015e8")
    expect(head.match(/<style>/g)).toHaveLength(1)
    expect(head).not.toMatch(/--purple:#5B2D8F/i)
  })

  it.each(pages)("%s: leaves the <head> to the tracking step, byte for byte", async (page) => {
    const { html } = await import(`@/app/${page}/content`)
    const head = (doc: string) => doc.slice(0, doc.search(/<\/head>/i))
    expect(head(withLandingPageLayout(html, shared, regionOf(page)))).toBe(head(html))
  })

  it("is idempotent", async () => {
    const { html } = await import("@/app/uk/monday-partner/content")
    const once = withLandingPageLayout(html, shared)
    expect(withLandingPageLayout(once, shared)).toBe(once)
  })
})

describe("withFaq", () => {
  it.each(pages)("%s: has a proper FAQ in the site's split layout", async (page) => {
    const { html } = await import(`@/app/${page}/content`)
    // Plain FAQ questions, not the package disclosures (<details class="pmore">).
    const questions = (html.match(/<details(?!\s+class=)/g) ?? []).length
    // Every ad page answers at least four of the questions buyers ask before booking.
    expect(questions).toBeGreaterThanOrEqual(4)
    const out = withLandingPageLayout(html, shared, regionOf(page))
    expect(out.match(/<section class="lp-faq\b[^"]*" id="faq">/g)).toHaveLength(1)
    const start = out.search(/<section class="lp-faq\b/)
    const faq = out.slice(start, out.indexOf("</section>", start))
    const head = faq.indexOf('<div class="lp-faq-head">')
    const list = faq.indexOf('<div class="lp-faq-list">')
    expect(head).toBeGreaterThan(0)
    expect(list).toBeGreaterThan(head)
    // Heading and contact line on the left, every question on the right, all closed.
    expect(faq.slice(head, list)).toMatch(/<h2 class="sec">/)
    expect(faq.slice(head, list)).toContain(`mailto:${FAQ_CONTACT_EMAIL}`)
    expect(faq.slice(head, list)).not.toContain("<details")
    expect(faq.slice(list).match(/<details>/g)).toHaveLength(questions)
    expect(out).not.toContain("<details open")
    expect(out.match(/<details(?!\s+class=)/g)).toHaveLength(questions)
  })

  it("is idempotent and leaves pages without questions alone", () => {
    const html = '<section class="alt"><div class="wrap"><p class="k">FAQ</p><h2 class="sec">Q</h2><details open><summary>A?</summary><div class="a">B.</div></details></div></section>'
    const once = withFaq(html)
    expect(once).toContain('<section class="lp-faq alt" id="faq">')
    expect(withFaq(once)).toBe(once)
    expect(withFaq("<section><div class=\"wrap\"><h2>x</h2></div></section>")).toBe("<section><div class=\"wrap\"><h2>x</h2></div></section>")
  })
})

describe("extractProof", () => {
  it("keeps the page's own quotes first and splits role from company", async () => {
    const { html } = await import("@/app/au/monday-for-engineering-architecture/content")
    const proof = extractProof(html)
    expect(proof.quotes[0]).toMatchObject({ authorName: "Allie Swindlehurst", authorRole: "Operations Manager", company: "Falkbuilt" })
  })

  it("turns text chips into approved logos and tops up missing ones", async () => {
    const { html } = await import("@/app/au/monday-for-construction/content")
    const names = extractProof(html).logos.map((l) => l.alt)
    expect(names).toHaveLength(6)
    expect(names).not.toContain("Acciona")
    expect(names).toContain("Qanstruct")
  })
})

describe("logo wall dedupe", () => {
  it("drops a region logo that reuses a page logo's image under another name", async () => {
    const { html } = await import("@/app/us/monday-partner/content")
    const page = extractProof(html).logos.find((l) => l.alt === "Craters & Freighters")!
    const fill = [
      { src: page.src.replace(/\?.*$/, "") + "?w=260&fit=max&auto=format", alt: "Craters & Freighters Franchise Co" },
      { src: "https://cdn.sanity.io/images/x/production/" + "a".repeat(40) + "-10x10.png", alt: "Other Client" },
    ]
    const out = withLandingPageLayout(html, shared, "NA", undefined, fill)
    const grid = out.match(/<div class="lpp-grid">([\s\S]*?)<\/div>\s*<\/div>\s*<\/section>/)![1]
    const alts = [...grid.matchAll(/alt="([^"]*)"/g)].map((m) => m[1])
    expect(alts.filter((a) => a.startsWith("Craters"))).toHaveLength(1)
    expect(alts).toContain("Other Client")
  })
})
