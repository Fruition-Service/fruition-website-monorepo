import { describe, expect, it } from "vitest"
import { withLandingPageTracking } from "./landingPage"
import { REGION_BOOKING } from "./regionBooking"
import { RYZE_PIXEL_URL } from "./ryzePixel"
import { CTA_VARIANTS, bandCopy } from "./landingPageBands"
import { html as legal } from "@/app/au/monday-for-legal-teams/content"
import { html as aiConsulting } from "@/app/au/ai-business-consulting-services/content"
import { html as monday } from "@/app/au/monday-consulting-services/content"

const opts = { source: "adwords-lp-au-test", region: "APAC" as const }

describe("withLandingPageTracking", () => {
  it("loads the site's GTM container in head and body", () => {
    const out = withLandingPageTracking(legal, opts)
    expect(out).toMatch(/<head[^>]*>\n<script>\(function\(w,d,s,l,i\)/)
    expect(out).toContain("'dataLayer','GTM-PF6XWTL6'")
    expect(out).toContain("googletagmanager.com/ns.html?id=GTM-PF6XWTL6")
  })

  it("replaces the Calendly placeholder with the region's calendar", () => {
    const out = withLandingPageTracking(legal, opts)
    expect(out).not.toContain('class="calendly-box"')
    expect(out).toContain(`data-url="${REGION_BOOKING.APAC.calendlyUrl}?hide_gdpr_banner=1&hide_event_type_details=1"`)
  })

  it("wires #-posting forms to /api/leads and pushes generate_lead", () => {
    const out = withLandingPageTracking(legal, opts)
    expect(out).toContain("fetch('/api/leads'")
    expect(out).toContain("event:'generate_lead'")
    // Honeypot-trapped bots (API answers spam:true) must not count as conversions.
    expect(out).toContain("if(!j.spam)try{(window.dataLayer")
    expect(out).toContain("if(!j.spam)try{if(window.fruitionOpenAiLead)")
    expect(out).toContain('var SOURCE="adwords-lp-au-test"')
  })

  it("fires the guarded Clarity enquiry event only after the lead is accepted", () => {
    const out = withLandingPageTracking(legal, opts)
    const guarded =
      "try{if(window.clarity){clarity('event','enquiry_submitted');clarity('set','form_source',SOURCE);}}catch(_){}"
    expect(out.split(guarded)).toHaveLength(2)
    const okCheck = out.indexOf("if(!j.ok)")
    expect(okCheck).toBeGreaterThan(-1)
    expect(out.indexOf(guarded)).toBeGreaterThan(okCheck)
    expect(out.indexOf(guarded)).toBeLessThan(out.indexOf(".catch(function(err){", okCheck))
  })

  it("loads PostHog once in head behind the consent gate and tags Calendly bookings", () => {
    const out = withLandingPageTracking(legal, opts)
    expect(out.split("posthog.init(")).toHaveLength(2)
    expect(out).toContain("phc_kQrn7uDvZwqM3ufvBn2QmP7Lm97RscjApS7gbcKMF6dt")
    expect(out).toContain('posthog.capture("booking_scheduled"')
    expect(out.indexOf("posthog.init(")).toBeLessThan(out.indexOf("</head>"))
  })

  it("loads Clarity in head behind the live-host and consent gates", () => {
    const out = withLandingPageTracking(legal, opts)
    expect(out.split("https://www.clarity.ms/tag/")).toHaveLength(2)
    expect(out).toContain("yp5rx7pre1")
    expect(out).toContain("fruition-visitor-consent")
    expect(out).toContain("www.fruitionservices.io")
    expect(out).toContain('clarity("event","enquiry_submitted")')
    expect(out.indexOf("clarity.ms/tag")).toBeLessThan(out.indexOf("</head>"))
  })

  it("gives the two formerly hand-wired AU pages the shared handler", () => {
    for (const page of [aiConsulting, monday]) {
      const out = withLandingPageTracking(page, opts)
      expect(out).toContain("fetch('/api/leads'")
      expect(out.match(/generate_lead/g)).toHaveLength(1)
    }
  })

  it("leaves pages with their own /api/leads handler alone", () => {
    const own = legal.replace("</body>", "<script>fetch('/api/leads');/*generate_lead*/</script></body>")
    const out = withLandingPageTracking(own, opts)
    expect(out).not.toContain("flp-party")
    expect(out.match(/generate_lead/g)).toHaveLength(1)
    expect(out).toContain("GTM-PF6XWTL6")
  })

  it("blocks free mailboxes on ad pages and sends the email domain as company", () => {
    const out = withLandingPageTracking(legal, opts)
    expect(out).toContain("var WORK_ONLY=SOURCE.indexOf('adwords-lp-')===0")
    expect(out).toContain('"gmail.com"')
    expect(out).toContain('"outlook.com"')
    expect(out).toContain("em.setCustomValidity(isFree(em.value.trim())?WORK_MSG:'')")
    expect(out).toContain("company:data.company||(isFree(email)?'':domainOf(email))")
  })

  it("dings, celebrates and scrolls to the booking band only after the lead is accepted", () => {
    const out = withLandingPageTracking(legal, opts)
    const okCheck = out.indexOf("if(!j.ok)")
    const celebrate = out.indexOf("ding(ac);\n          celebrate();")
    expect(okCheck).toBeGreaterThan(-1)
    expect(celebrate).toBeGreaterThan(okCheck)
    expect(out).toContain("document.getElementById('book')")
    expect(out).toContain("prefers-reduced-motion: reduce")
    expect(legal).toContain('id="book"')
  })

  it("adds social preview tags built from the page's own title", () => {
    const out = withLandingPageTracking(legal, opts)
    const image = out.match(/<meta property="og:image" content="([^"]+)">/)?.[1]
    expect(image).toBeDefined()
    const url = new URL(image!.replace(/&amp;/g, "&"))
    expect(url.pathname).toBe("/og-card")
    expect(url.searchParams.get("eyebrow")).toBe("monday.com Partner · Australia")
    expect(url.searchParams.get("title")).not.toMatch(/Fruition$/)
    expect(out).toContain('<meta name="twitter:card" content="summary_large_image">')
    expect(out.indexOf('property="og:title"')).toBeLessThan(out.indexOf("</head>"))
  })

  it("links the site favicon in head", () => {
    const out = withLandingPageTracking(legal, opts)
    const head = out.slice(0, out.indexOf("</head>"))
    expect(head).toContain('<link rel="icon" href="/favicon.ico" sizes="any">')
    expect(head).toContain('<link rel="icon" href="/icon.png" type="image/png" sizes="512x512">')
    expect(head).toContain('<link rel="apple-touch-icon" href="/apple-icon.png" sizes="180x180">')
  })

  it("loads the Ryze pixel once in head, behind the consent gate", () => {
    const out = withLandingPageTracking(legal, opts)
    const head = out.slice(0, out.indexOf("</head>"))
    expect(RYZE_PIXEL_URL).toBe("https://px.get-ryze.ai/px.js?key=rz_pk_7654460176d69d2f0bcdc138eca3264f")
    expect(out.split(RYZE_PIXEL_URL)).toHaveLength(2)
    expect(head).toContain(RYZE_PIXEL_URL)
    expect(head).toContain("window.ryzeq=window.ryzeq||[]")
    expect(head).toContain('"fruition-visitor-consent")==="declined"')
    expect(head).toContain("s.async=true")
  })

  it("sends a Calendly booking to Ryze as a lead", () => {
    const out = withLandingPageTracking(legal, opts)
    expect(out).toContain('e.origin!=="https://calendly.com"')
    expect(out).toContain('e.data.event!=="calendly.event_scheduled"')
    expect(out).toContain('window.ryzeq.push(["track","lead"])')
  })
})

describe("CTA A/B test", () => {
  it("runs on the monday.com partner pages, after the lead form script", async () => {
    const { html } = await import("@/app/us/monday-partner/content")
    const out = withLandingPageTracking(html, { source: "adwords-lp-us-monday-partner", region: "NA" })
    expect(out).toContain("fr_lp_cta")
    expect(out).toContain("lp_cta_booking")
    expect(out.indexOf("fr_lp_cta")).toBeGreaterThan(out.indexOf("/api/leads"))
    expect(out).toContain("lp_cta_variant:window.fruitionLpCta")
  })

  it("covers the SEA partner page", async () => {
    const { html } = await import("@/app/sea/monday-partner-singapore-malaysia/content")
    const out = withLandingPageTracking(html, { source: "adwords-lp-sea-monday-partner-singapore-malaysia", region: "SEA" })
    expect(out).toContain("fr_lp_cta")
  })

  it("leaves other pages alone", () => {
    const out = withLandingPageTracking(legal, { source: "adwords-lp-au-monday-for-legal-teams", region: "APAC" })
    expect(out).not.toContain("fr_lp_cta")
  })

  it("keeps the control as the first variant, matching the server-rendered button", () => {
    expect(CTA_VARIANTS[0].label).toBe(bandCopy("adwords-lp-us-monday-partner", "NA")!.audit[3])
    expect(new Set(CTA_VARIANTS.map((v) => v.id)).size).toBe(CTA_VARIANTS.length)
  })
})
