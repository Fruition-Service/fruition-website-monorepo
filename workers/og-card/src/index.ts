import { CustomFont, ImageResponse, cache } from "@cf-wasm/og/workerd"
import semibold from "./assets/Poppins-SemiBold.ttf"
import regular from "./assets/Poppins-Regular.ttf"
import logoSvg from "./assets/logo-fruition-white.svg"

/**
 * Social preview card (1200x630) for every fruitionservices.io page that has no
 * image of its own. The site's `buildOgMetadata` points og:image here with
 * `?title=...&desc=...&path=...&v=...`; the card is fully determined by the query
 * string, so it is cached hard and `v` is bumped whenever the design changes.
 *
 * Layout and colours are the shared page-preview template that every brand uses
 * (~/Images/Logos/Fruition/og/fruition-og-page-template.html, made by
 * ~/Images/Logos/_tools/og_page.py): white logo top left, title, description,
 * `domain/path` at the bottom, on the brand's purple gradient, no bar. The logo file is
 * the library's fruition-full-dark.svg. satori cannot read CSS variables, so the
 * colours are written out here.
 */

const DOMAIN = "fruitionservices.io"
const MAX_TITLE = 110
const MAX_DESC = 160
const MAX_URL = 64
const MUTED = "#EFE3FF"
const LOGO_HEIGHT = 52
const LOGO_WIDTH = Math.round((LOGO_HEIGHT * 1241) / 255)
const LOGO = `data:image/svg+xml;base64,${btoa(logoSvg)}`

type Node = { type: string; key?: string; props: { style?: Record<string, unknown>; children?: unknown; [k: string]: unknown } }
const h = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({
  type,
  props: { style, children, ...extra },
})

function clean(value: string | null, max: number): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim()
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}\u2026` : text
}

function card(title: string, description: string, url: string): Node {
  // Same size steps as og_page.py, so long titles stay inside the card.
  const n = title.length
  const titleSize = n <= 28 ? 72 : n <= 44 ? 62 : n <= 64 ? 52 : 44

  return h(
    "div",
    {
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: "64px 72px 60px 72px",
      fontFamily: "Poppins",
      color: "#FFFFFF",
      backgroundColor: "#7A2FF2",
      backgroundImage: "linear-gradient(120deg, #7A2FF2, #B47CF4)",
    },
    [
      h("img", { alignSelf: "flex-start" }, undefined, { src: LOGO, width: LOGO_WIDTH, height: LOGO_HEIGHT, key: "logo" }),
      h(
        "div",
        { display: "flex", flexDirection: "column" },
        [
          h(
            "div",
            { display: "flex", fontSize: titleSize, fontWeight: 600, lineHeight: 1.08, letterSpacing: -0.02 * titleSize, maxWidth: 1010 },
            title,
            { key: "title" },
          ),
          ...(description
            ? [
                h(
                  "div",
                  { display: "flex", marginTop: 22, fontSize: 28, lineHeight: 1.35, color: MUTED, maxWidth: 900, fontWeight: 400 },
                  description,
                  { key: "desc" },
                ),
              ]
            : []),
        ],
        { key: "text" },
      ),
      h("div", { display: "flex", fontSize: 24, color: MUTED, fontWeight: 400 }, url, { key: "url" }),
    ],
  )
}

export default {
  async fetch(request, _env, ctx) {
    const url = new URL(request.url)
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 })
    }
    cache.setExecutionContext(ctx)

    // Each card is immutable for its query string: serve repeats from the edge cache.
    const cacheKey = new Request(url.toString(), { method: "GET" })
    const hit = await caches.default.match(cacheKey)
    if (hit) return hit

    const title = clean(url.searchParams.get("title"), MAX_TITLE) || "monday.com consulting, automation & AI"
    const description = clean(url.searchParams.get("desc"), MAX_DESC)
    const path = clean(url.searchParams.get("path"), MAX_URL)
    const shown = path.startsWith("/") ? `${DOMAIN}${path}` : DOMAIN

    const image = await ImageResponse.async(card(title, description, shown) as never, {
      width: 1200,
      height: 630,
      format: "png",
      fonts: [
        new CustomFont("Poppins", semibold, { weight: 600, style: "normal" }),
        new CustomFont("Poppins", regular, { weight: 400, style: "normal" }),
      ],
    })
    const headers = new Headers(image.headers)
    headers.set("Content-Type", "image/png")
    headers.set("Cache-Control", "public, max-age=86400, s-maxage=31536000, immutable")
    headers.set("X-Robots-Tag", "noindex")
    const response = new Response(image.body, { status: 200, headers })
    ctx.waitUntil(caches.default.put(cacheKey, response.clone()))
    return response
  },
} satisfies ExportedHandler
