import { urlFor } from "@/sanity/image"

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fruitionservices.io"
const SITE_NAME = "Fruition"
const DEFAULT_OG_IMAGE = `${SITE_URL}/opengraph-image.jpg`
const DEFAULT_OG_IMAGE_ALT =
  "Fruition logo above its partner badges: monday.com Platinum, Atlassian Platinum, OpenAI Select, Claude Partner Network, Make, HubSpot, AWS, ClickUp, n8n, ElevenLabs and Google Cloud"
/** Bump when the /og-card design changes (workers/og-card): the cards are cached as immutable. */
const OG_CARD_VERSION = "2"
const OG_CARD_DESC_MAX = 110
const DEFAULT_TITLE =
  "Fruition | monday.com Platinum Partners | monday CRM Experts"
const DEFAULT_DESCRIPTION =
  "monday.com Partner certified - Fruition is an expert in Monday implementation and integration. Our monday.com consultants partners with you to integrate and automate Sales, Projects & Operations"

export interface OgMetadataInput {
  title?: string | null
  description?: string | null
  path: string
  /**
   * Explicit image URL. When neither this nor `ogImageSource` is given, the page
   * gets its own generated /og-card image (title + section) instead of the site default.
   */
  image?: string | null
  /** Sanity image source — resolved via urlFor to 1200×630. Takes precedence over `image`. */
  ogImageSource?: unknown
  /**
   * Open Graph locale (`og:locale`) in ISO language_TERRITORY form, e.g. `en_AU`.
   * Defaults to `en_US`, which stays the site default.
   */
  locale?: string
  /** Extra OpenGraph / Twitter fields merged on top of the generated defaults. */
  extra?: {
    openGraph?: Record<string, unknown>
    twitter?: Record<string, unknown>
  }
}

/**
 * Build openGraph + twitter metadata objects for a page.
 *
 * Falls back to site-wide defaults when title/description are empty.
 * Supports `ogImageSource` (Sanity image ref) and `extra` for article metadata.
 */
export function buildOgMetadata(input: OgMetadataInput) {
  const url = `${SITE_URL}${input.path}`
  const title = input.title || DEFAULT_TITLE
  const description = input.description || DEFAULT_DESCRIPTION
  const image = buildOgImage(
    input.ogImageSource,
    // The homepage keeps the partner-badge artwork; every other page gets its own card.
    input.image ?? (input.path === "/" ? DEFAULT_OG_IMAGE : ogCardUrl(title, input.path, description)),
  )

  const imageAlt = image === DEFAULT_OG_IMAGE ? DEFAULT_OG_IMAGE_ALT : title

  const og: Record<string, unknown> = {
    type: "website",
    siteName: SITE_NAME,
    locale: input.locale ?? "en_US",
    url,
    title,
    description,
    images: image ? [{ url: image, width: 1200, height: 630, alt: imageAlt }] : [],
    ...(input.extra?.openGraph ?? {}),
  }

  const tw: Record<string, unknown> = {
    card: "summary_large_image",
    title,
    description,
    images: image ? [{ url: image, alt: imageAlt }] : [],
    ...(input.extra?.twitter ?? {}),
  }

  return {
    openGraph: og,
    twitter: tw,
  }
}

/**
 * hreflang alternates shared by the six regional monday.com partner pages, so
 * each one points search engines at the same set (monday 2909138172). Keys are
 * lowercase to match the tags as requested; Australia is the x-default.
 */
export const LOCATION_PAGE_HREFLANG = {
  "en-au": "/monday-partner-australia",
  "en-gb": "/monday-partner-uk",
  "en-us": "/monday-partner-us",
  "en-sg": "/monday-partner-singapore",
  "en-in": "/monday-partner-india",
  "en-ph": "/monday-partner-philippines",
  "x-default": "/monday-partner-australia",
} as const

/** Absolute-URL `alternates.languages` for the regional partner pages. */
export function locationHreflangAlternates(): Record<keyof typeof LOCATION_PAGE_HREFLANG, string> {
  return Object.fromEntries(
    Object.entries(LOCATION_PAGE_HREFLANG).map(([lang, path]) => [lang, `${SITE_URL}${path}`]),
  ) as Record<keyof typeof LOCATION_PAGE_HREFLANG, string>
}

/**
 * Build an absolute image URL from a Sanity image reference.
 *
 * Uses 1200×630 crop suitable for OG/Twitter cards.
 * Falls back to the site-wide default OG image when source is missing/invalid.
 */
export function buildOgImage(
  source?: unknown,
  fallbackUrl?: string | null,
): string {
  if (!source) return fallbackUrl || DEFAULT_OG_IMAGE
  try {
    // Always JPEG: an animated GIF cover upscaled to 1200×630 came out at 12-18 MB
    // (over Facebook's 8 MB and LinkedIn's 5 MB limits, so no preview at all),
    // and LinkedIn does not render WebP/AVIF previews.
    return urlFor(source).width(1200).height(630).fit("crop").format("jpg").quality(85).url()
  } catch {
    return fallbackUrl || DEFAULT_OG_IMAGE
  }
}

/**
 * The headline for the card: the leading part of the SEO title, cut at the first
 * " | " or spaced dash, without the "| Fruition …" / ": Fruition Blog" brand tails
 * (the card already carries the logo).
 */
export function ogCardTitle(title: string): string {
  const parts = title
    .replace(/:\s*Fruition Blog$/i, "")
    .split(/\s+[|\u2014\u2013]\s+/)
    .map((p) => p.trim())
    .filter((p) => p && !/^Fruition( Services)?$/i.test(p))
  return parts[0] ?? title
}

/**
 * The line under the headline on the card: the page's meta description, cut to about 110
 * characters at a sentence break (never mid-word; an ellipsis marks a cut inside a sentence).
 */
export function ogCardDescription(description: string): string {
  const text = description.replace(/\s+/g, " ").trim()
  if (text.length <= OG_CARD_DESC_MAX) return text
  // Keep whole sentences while they fit within the limit plus a little slack.
  let end = -1
  for (const m of text.matchAll(/[.!?](?=\s|$)/g)) {
    if (m.index + 1 > OG_CARD_DESC_MAX + 15) break
    end = m.index + 1
  }
  if (end >= 40) return text.slice(0, end)
  const cut = text.slice(0, OG_CARD_DESC_MAX + 1)
  const space = cut.lastIndexOf(" ")
  return `${cut.slice(0, space > 0 ? space : OG_CARD_DESC_MAX).replace(/[\s,;:\-]+$/, "")}\u2026`
}

/**
 * Absolute URL of the generated per-page social card (workers/og-card): the page's short title,
 * its description and its site path (the card prints `fruitionservices.io<path>` at the bottom).
 */
export function ogCardUrl(title: string, path: string, description = ""): string {
  const params = new URLSearchParams({ title: ogCardTitle(title) })
  const desc = ogCardDescription(description)
  if (desc) params.set("desc", desc)
  if (path && path !== "/") params.set("path", path)
  params.set("v", OG_CARD_VERSION)
  return `${SITE_URL}/og-card?${params.toString()}`
}

/**
 * Async convenience export for root layout back-compat.
 * Returns the default OG image URL.
 */
export async function defaultOgImage(): Promise<string> {
  return DEFAULT_OG_IMAGE
}
