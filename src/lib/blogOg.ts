import manifest from "./blogOgManifest.json"

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fruitionservices.io"
const previews = manifest as Record<string, string>

/**
 * Static link preview for a blog post: the cover photo with the Fruition logo, 1200x630, made by
 * `scripts/og-blog.mjs` and served from public/og/blog (never bundled into the Worker).
 *
 * Returns undefined when the post has no preview yet, or when its cover was changed in Sanity after
 * the preview was made (the manifest holds the cover's short id). The caller then keeps the live cover crop.
 */
export function blogOgImage(slug: string, cover: unknown): string | undefined {
  const ref = (cover as { asset?: { _ref?: string } } | null | undefined)?.asset?._ref
  const key = ref?.split("-")[1]?.slice(0, 8)
  if (!key || previews[slug] !== key) return undefined
  return `${SITE_URL}/og/blog/${slug}.jpg`
}
