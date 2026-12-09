import { describe, it, expect } from "vitest"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { PAGE_PRODUCT_NAMES, pageProduct } from "./bookingProducts"

describe("pageProduct", () => {
  it("names the product of a partner page", () => {
    expect(pageProduct("/partnerships/grok-bot-partner")).toBe("Grok Bot")
    expect(pageProduct("/partnerships/grok-bot-partner/")).toBe("Grok Bot")
    expect(pageProduct("/hubspot-consulting")).toBe("HubSpot")
    expect(pageProduct("/partnerships/anthropic-claude-partner")).toBe("Claude")
  })

  it("treats monday.com region, industry and solution pages as monday.com", () => {
    expect(pageProduct("/monday-partner-australia")).toBe("monday.com")
    expect(pageProduct("/monday-for-construction")).toBe("monday.com")
    expect(pageProduct("/monday-consulting-solutions/monday-for-hr")).toBe("monday.com")
    expect(pageProduct("/monday-crm-consulting")).toBe("monday.com")
  })

  it("leaves general pages with nothing picked", () => {
    expect(pageProduct("/")).toBeNull()
    expect(pageProduct("/contact-us")).toBeNull()
    expect(pageProduct("/partnerships")).toBeNull()
    expect(pageProduct("/post/claude-github-repositories")).toBeNull()
    expect(pageProduct(null)).toBeNull()
  })

  it("only maps pages that exist", () => {
    // Unknown /partnerships/<slug> renders an empty 200 shell, so a typo here
    // would never show up as a broken link.
    const app = join(__dirname, "..", "app")
    for (const path of [
      "/partnerships/grok-bot-partner", "/partnerships/meta-muse-partner", "/partnerships/openclaw-partner",
      "/partnerships/vapi-partner", "/partnerships/elevenlabs-partner", "/partnerships/clay-partner",
      "/partnerships/supabase-partner", "/partnerships/aircall-partner", "/partnerships/make-partners",
      "/partnerships/n8n-integration-partner", "/partnerships/certified-clickup-partner",
      "/partnerships/anthropic-claude-partner", "/partnerships/openai-chatgpt-partner",
      "/hubspot-consulting", "/atlassian-consulting", "/integrations/whatsapp", "/integrations/zapier",
    ]) {
      expect(existsSync(join(app, path, "page.tsx")), path).toBe(true)
      expect(pageProduct(path), path).not.toBeNull()
    }
  })

  it("keeps product names short enough to be monday labels", () => {
    for (const name of PAGE_PRODUCT_NAMES) expect(name.length).toBeLessThanOrEqual(60)
  })
})
