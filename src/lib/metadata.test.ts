import { describe, expect, it } from "vitest"
import { buildOgMetadata, ogCardDescription, ogCardTitle, ogCardUrl } from "./metadata"

const ogImage = (meta: ReturnType<typeof buildOgMetadata>) =>
  (meta.openGraph.images as { url: string }[])[0].url

describe("ogCardTitle", () => {
  it("keeps the headline and drops the brand tail", () => {
    expect(ogCardTitle("AI Agent Development | Fruition: Production Agents on Claude, Copilot, Vertex, Bedrock")).toBe("AI Agent Development")
    expect(ogCardTitle("monday.com Platinum Consulting Partner in the UK | Fruition Services")).toBe(
      "monday.com Platinum Consulting Partner in the UK",
    )
    expect(ogCardTitle("Ishani Dhar Chowdhury: Fruition Blog")).toBe("Ishani Dhar Chowdhury")
    expect(ogCardTitle("monday.com Platinum Partner UK \u2014 Fixed-Fee Implementation | Fruition")).toBe(
      "monday.com Platinum Partner UK",
    )
    expect(ogCardTitle("Fixed-Fee Implementation")).toBe("Fixed-Fee Implementation")
    expect(ogCardTitle("Fruition | monday.com Consulting, Automation & Transformation")).toBe(
      "monday.com Consulting, Automation & Transformation",
    )
  })
})

describe("ogCardDescription", () => {
  it("keeps a short description whole", () => {
    expect(ogCardDescription("Boards, automations and dashboards set up around how you work.")).toBe(
      "Boards, automations and dashboards set up around how you work.",
    )
  })

  it("cuts a long description at a sentence break", () => {
    const text =
      "monday.com for in-house legal and contract teams in Australia. Matter intake, contract lifecycle, approvals and obligations, built by a Platinum Partner."
    expect(ogCardDescription(text)).toBe("monday.com for in-house legal and contract teams in Australia.")
  })

  it("never cuts mid-word when one sentence runs long", () => {
    const text =
      "Fruition helps teams implement monday.com, automation and scalable operating systems for modern work across every department of the business"
    const out = ogCardDescription(text)
    expect(out.endsWith("\u2026")).toBe(true)
    expect(out.length).toBeLessThanOrEqual(112)
    expect(text.startsWith(out.slice(0, -1))).toBe(true)
    expect(text[out.length - 1]).toBe(" ")
  })
})

describe("buildOgMetadata images", () => {
  it("gives a page without an image its own card: title, description and path", () => {
    const url = new URL(
      ogImage(
        buildOgMetadata({
          title: "Certified Aircall Partner | Fruition",
          description: "Aircall and monday.com connected so every call lands in the right record.",
          path: "/partnerships/aircall-partner",
        }),
      ),
    )
    expect(url.pathname).toBe("/og-card")
    expect(url.searchParams.get("title")).toBe("Certified Aircall Partner")
    expect(url.searchParams.get("desc")).toBe("Aircall and monday.com connected so every call lands in the right record.")
    expect(url.searchParams.get("path")).toBe("/partnerships/aircall-partner")
    expect(url.searchParams.get("eyebrow")).toBeNull()
    expect(url.searchParams.get("v")).toBe("2")
  })

  it("prints the regional page path on the card", () => {
    expect(new URL(ogCardUrl("x", "/monday-partner-uk")).searchParams.get("path")).toBe("/monday-partner-uk")
  })

  it("keeps the badge artwork on the homepage and explicit images elsewhere", () => {
    expect(ogImage(buildOgMetadata({ title: "Home", path: "/" }))).toMatch(/\/opengraph-image\.jpg$/)
    expect(ogImage(buildOgMetadata({ title: "x", path: "/x", image: "https://example.com/a.png" }))).toBe("https://example.com/a.png")
  })

  it("serves Sanity covers as JPEG so GIF/WebP covers still preview", () => {
    const url = ogImage(
      buildOgMetadata({
        title: "Post",
        path: "/post/x",
        ogImageSource: { asset: { _ref: "image-0d10b154fa5ffa16cd0e7b8a20b5ea05ae4bc873-800x600-gif" } },
      }),
    )
    expect(url).toContain("fm=jpg")
    expect(url).toContain("w=1200")
  })
})

describe("buildOgMetadata locale", () => {
  it("defaults og:locale to en_US", () => {
    expect(buildOgMetadata({ title: "x", path: "/x" }).openGraph.locale).toBe("en_US")
  })

  it("honours an explicit locale", () => {
    expect(buildOgMetadata({ title: "x", path: "/monday-partner-uk", locale: "en_GB" }).openGraph.locale).toBe("en_GB")
  })
})
