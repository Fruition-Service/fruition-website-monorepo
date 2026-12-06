#!/usr/bin/env node
/**
 * Blog link previews: one static 1200x630 JPEG per post, made from the post's own cover photo
 * with the Fruition white logo top left (shared Kelin Studio template).
 *
 *   node scripts/og-blog.mjs            make previews for new posts and posts whose cover changed
 *   node scripts/og-blog.mjs --all      remake every post
 *   node scripts/og-blog.mjs <slug>...  remake only these posts
 *
 * Needs the laptop's Chrome and ~/Images/Logos/_tools/og_blog.py (so it runs on a laptop, not in CI).
 * Output: public/og/blog/<slug>.jpg (served as a static asset, never bundled into the Worker) and
 * src/lib/blogOgManifest.json ({ slug: short cover image id }). The post page only uses a preview
 * when the manifest's cover id still matches the post's cover, so an edited cover falls back to the
 * live cover crop until this script is re-run. Commit both, then ship as usual.
 */
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync, rmSync } from "node:fs"
import { tmpdir, homedir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const OUT_DIR = join(root, "public/og/blog")
const MANIFEST = join(root, "src/lib/blogOgManifest.json")
const TOOL = join(homedir(), "Images/Logos/_tools/og_blog.py")
const CONCURRENCY = 3
const run = promisify(execFile)
/** Short id of a cover image asset ("image-<hash>-WxH-ext" -> first 8 hash chars). The post page makes the same key. */
const coverKey = (assetId) => assetId.split("-")[1].slice(0, 8)

const project = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "bt6nb58h"
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production"
const query = `*[_type=="blogPost" && defined(slug.current)]|order(publishedAt desc){
  "slug": slug.current,
  "asset": coalesce(coverImage, mainImage, featuredImage, heroImage, body[_type=="image"][0]).asset->{_id,url}
}`

const args = process.argv.slice(2)
const all = args.includes("--all")
const only = args.filter((a) => !a.startsWith("--"))

const res = await fetch(`https://${project}.apicdn.sanity.io/v2024-01-01/data/query/${dataset}?query=${encodeURIComponent(query)}`)
if (!res.ok) throw new Error(`Sanity query failed: ${res.status}`)
const posts = (await res.json()).result.filter((p) => p.asset?.url)

const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {}
const jpgPath = (slug) => join(OUT_DIR, `${slug}.jpg`)
const todo = posts.filter((p) => {
  if (only.length) return only.includes(p.slug)
  if (all) return true
  return manifest[p.slug] !== coverKey(p.asset._id) || !existsSync(jpgPath(p.slug))
})
console.log(`${posts.length} posts, ${todo.length} to make`)

mkdirSync(OUT_DIR, { recursive: true })
const work = join(tmpdir(), `og-blog-${process.pid}`)
mkdirSync(work, { recursive: true })

let i = 0
async function worker() {
  while (i < todo.length) {
    const p = todo[i++]
    try {
      const src = join(work, `${p.slug}.src`)
      const img = await fetch(p.asset.url)
      if (!img.ok) throw new Error(`photo ${img.status}`)
      writeFileSync(src, Buffer.from(await img.arrayBuffer()))
      await run("python3", [TOOL, "fruition", "--image", src, "--out", jpgPath(p.slug)])
      const kb = Math.round(statSync(jpgPath(p.slug)).size / 1024)
      if (kb > 300) console.warn(`  ${p.slug}: ${kb} KB (over 300)`)
      manifest[p.slug] = coverKey(p.asset._id)
      console.log(`ok ${p.slug} ${kb} KB`)
    } catch (e) {
      console.error(`FAIL ${p.slug}: ${e.message}`)
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker))
rmSync(work, { recursive: true, force: true })

const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(MANIFEST, JSON.stringify(sorted, null, 2) + "\n")
console.log(`manifest: ${Object.keys(sorted).length} posts`)
