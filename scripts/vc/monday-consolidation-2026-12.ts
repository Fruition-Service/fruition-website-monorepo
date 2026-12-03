/**
 * Consolidate the three monday.com pages into /monday-partner-australia (monday item 2918501227,
 * Dec 2026). /monday-implementation-consultants and /partnerships/monday-consulting-partner are
 * retired and 301 to /monday-partner-australia (next.config.ts).
 *
 *   1. vcPage-monday-partner-australia gets the 15-part plan as 17 sections (only `sections` is set;
 *      seoTitle, seoDescription, ogImage, path and group are not touched):
 *        1 hero (35cd69e19f05)            2 client logos (c42bca5b09ff, best-known first)
 *        3 Star Aviation video (new)      4 Tourism NT case card (new)
 *        5 services with screenshots (61dac82eda26, compact "cards-tight")
 *        6 monday.com products, 3x2 logo cards (new vcProducts, layout "grid3")
 *        7 booking (ba509c90fae8)         8 testimonials (8154b4be0527)
 *        9 implementation process (79a6111185e5, now the 3-phase bar cards)
 *       10 Josh (new vcPractitioners)    11 team grid without Josh (ebb5d0856b66, 4 per row)
 *       12 locations (79a4b80c70da)      13 DIY vs consultants table (new)
 *       14 mid-page CTA band (19971b8d3d11, now the implementation page's copy)
 *       15 partner status (new)          16 FAQ (e6d955eb187b)      17 closing (aae103cab8a2)
 *      Dropped (kept in the backup): the old video d9d5b5151cd2, statsRow 22aca7a64d65, answer b6df7aa835ee.
 *   2. The two retired vcPage documents are deleted (the backup holds them; --restore puts them back).
 *   3. Navigation and footer (siteSettings): the "Implementation consultants" links are removed, the
 *      monday.com partner links point at /monday-partner-australia.
 *   4. Every other published document that links to a retired URL now links to /monday-partner-australia.
 *      Drafts are left alone.
 *
 *   npx tsx scripts/vc/monday-consolidation-2026-12.ts                      # dry run
 *   npx tsx scripts/vc/monday-consolidation-2026-12.ts --apply              # backup, upload, write
 *   npx tsx scripts/vc/monday-consolidation-2026-12.ts --apply --page-only  # step 1 only
 *   npx tsx scripts/vc/monday-consolidation-2026-12.ts --restore scripts/sanity-backups/monday-consolidation-2026-12.json --apply
 *   npx tsx scripts/vc/monday-consolidation-2026-12.ts --staging [--delete]  # the new sections on a throwaway
 *       document (vcPage-mc26-staging, path /mc26-staging, not linked or in the sitemap) to check locally
 *       before the live page changes; --delete removes it
 *
 * Re-runnable: the backup is written once (first --apply) and is then the "before" state every later
 * run builds from, so sections are updated in place, never duplicated, and work already done is skipped.
 */
import { randomBytes } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createClient } from '@sanity/client'
import { config } from 'dotenv'

config({ path: '.env.local', quiet: true })
const APPLY = process.argv.includes('--apply')
const PAGE_ONLY = process.argv.includes('--page-only')
const restoreIdx = process.argv.indexOf('--restore')
const STAGING = process.argv.includes('--staging')
const STAGING_ID = 'vcPage-mc26-staging'
const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  apiVersion: '2024-10-01',
  token: process.env.SANITY_WRITE_TOKEN,
  useCdn: false,
})
const k = () => randomBytes(6).toString('hex')

const AU = 'vcPage-monday-partner-australia'
const IMPL = 'vcPage-monday-implementation-consultants'
const CP = 'vcPage-monday-consulting-partner'
const SETTINGS = 'siteSettings'
const NEW = '/monday-partner-australia'
const BACKUP = 'scripts/sanity-backups/monday-consolidation-2026-12.json'
const POSTER_FILE = '/Users/astrid/monday-consolidated-refs/poster-star-aviation.jpg'

type Doc = { _id: string; _rev: string; _type: string; [key: string]: unknown }
type Section = { _key: string; _type: string; [key: string]: unknown }
type Img = { _type: 'image'; alt?: string; asset: { _type: 'reference'; _ref: string } }
const img = (ref: string, alt?: string): Img => ({ _type: 'image', ...(alt ? { alt } : {}), asset: { _type: 'reference', _ref: ref } })

// ---------------------------------------------------------------- links

// A retired URL, relative or absolute. Not preceded by a word character, so
// /au/monday-implementation-consultants and /uk/... (ad landing pages) and
// /consulting-blog/tags/... are left alone.
const LINK_RE = /(?:(https:\/\/(?:www\.)?fruitionservices\.io)|(?<![\w./-]))\/(?:monday-implementation-consultants|partnerships\/monday-consulting-partner)(?![\w-])\/?/g
const hasOld = (v: unknown) => [...JSON.stringify(v).matchAll(LINK_RE)].length > 0
const hrefOf = (x: unknown) => (x && typeof x === 'object' ? (x as { href?: unknown }).href : undefined)
const isNewHref = (h: unknown) => typeof h === 'string' && h.replace(/^https:\/\/(?:www\.)?fruitionservices\.io/, '').replace(/\/$/, '') === NEW
function rewrite(v: unknown): unknown {
  if (typeof v === 'string') return v.replace(LINK_RE, (_m, host) => `${host ?? ''}${NEW}`)
  if (Array.isArray(v)) {
    // A link list that already has a /monday-partner-australia entry (pricing and implementation
    // packages region cards) loses the retired entry instead of getting a second card to the same page.
    const hasNew = v.some((x) => isNewHref(hrefOf(x)))
    return v.filter((x) => !(hasNew && typeof hrefOf(x) === 'string' && hasOld(hrefOf(x)))).map(rewrite)
  }
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([a, b]) => [a, rewrite(b)]))
  return v
}
const isImplHref = (h: unknown) => typeof h === 'string' && /^(https:\/\/(?:www\.)?fruitionservices\.io)?\/monday-implementation-consultants\/?$/.test(h)
/** Drops every {href: /monday-implementation-consultants} entry, at any depth. */
function dropImplLinks(v: unknown): unknown {
  if (Array.isArray(v)) return v.filter((x) => !(x && typeof x === 'object' && isImplHref((x as { href?: unknown }).href))).map(dropImplLinks)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([a, b]) => [a, dropImplLinks(b)]))
  return v
}

// ---------------------------------------------------------------- assets

const LOGOS: { key: string; file: string; svg?: boolean }[] = [
  { key: 'crm', file: 'public/images/monday-crm-logo.avif' },
  { key: 'wm', file: 'public/images/monday-wm-logo.avif' },
  { key: 'svc', file: 'public/images/monday-svc-logo.avif' },
  { key: 'dev', file: 'public/images/monday-dev-logo.avif' },
  { key: 'mark', file: 'public/images/home/logos/monday.svg', svg: true },
]

/** avif and svg become png first (sips keeps the avif alpha; rsvg-convert renders the svg at 2x the 60px lockups). */
function toPng(file: string, svg?: boolean): string {
  const out = join(tmpdir(), `mc26-${file.split('/').pop()!.replace(/\.\w+$/, '')}.png`)
  if (svg) execFileSync('rsvg-convert', ['-h', '120', file, '-o', out])
  else execFileSync('sips', ['-s', 'format', 'png', file, '--out', out], { stdio: 'ignore' })
  return out
}

async function upload(file: string, filename: string): Promise<string> {
  if (!APPLY && !STAGING) return `image-<${filename}>`
  const a = await client.assets.upload('image', createReadStream(file), { filename })
  return a._id
}

// ---------------------------------------------------------------- sections

function buildSections(au: Doc & { sections: Section[] }, impl: Doc & { sections: Section[] }, cp: Doc & { sections: Section[] }, refs: { poster: string; logo: Record<string, string> }): Section[] {
  const pick = (d: { sections: Section[]; _id: string }, key: string) => {
    const s = d.sections.find((x) => x._key === key)
    if (!s) throw new Error(`${d._id}: section ${key} not found`)
    return structuredClone(s)
  }
  const tone = (s: Section, t?: 'plain' | 'alt') => {
    const c = { ...s }
    if (t) c.tone = t
    return c
  }

  // 1. Hero, unchanged.
  const hero = pick(au, '35cd69e19f05')

  // 2. Logos: the same nine, best-known Australian brands first.
  const logos = pick(au, 'c42bca5b09ff') as Section & { logos: { alt: string }[] }
  const ORDER = ['Telstra', 'CSIRO', 'SBS', 'Specsavers', 'Ticketek', 'Carsales', 'Transport for NSW', 'Reserve Bank of Australia', 'Queensland Health']
  const sorted = ORDER.map((name) => logos.logos.find((l) => l.alt === name))
  if (sorted.some((l) => !l) || logos.logos.length !== 9) throw new Error('client logos: expected exactly the nine named logos')
  logos.logos = sorted as { alt: string }[]

  // 3. Star Aviation video, from the implementation page, with the client on camera as the poster.
  const video = { ...pick(impl, '2c08c8cc0af7'), _key: 'mc26-video-star-aviation', tone: 'plain' } as Section
  video.poster = img(refs.poster, 'Star Aviation, powered by Fruition and monday.com')

  // 4. One Australian case card.
  const cases: Section = {
    _key: 'mc26-cases-au',
    _type: 'vcCases',
    tone: 'alt',
    head: { _type: 'vcHead', badge: 'More client work', heading: 'Australian teams, *real builds.*', lead: "Another Australian rollout, in the client's words." },
    cases: [{ _key: 'mc26tourismnt', _type: 'reference', _ref: 'vcCase-tourism-nt' }],
  }

  // 5. Services: copy unchanged, a screenshot on every card, compact cards.
  const services = pick(au, '61dac82eda26') as Section & { items: { _key: string; image?: Img }[] }
  const implCards = pick(impl, '552ea9ca9f01') as Section & { items: { _key: string; image: Img }[] }
  const implImg = (key: string) => {
    const it = implCards.items.find((i) => i._key === key)
    if (!it) throw new Error(`implementation card ${key} not found`)
    return img(it.image.asset._ref)
  }
  const SHOTS: Record<string, Img> = {
    '3391901e9f65': implImg('9f2ae6c68751'), // monday.com Implementation  <- "Build a high-level roll-up of all your boards."
    '70e3a2a8ff81': implImg('f73c0ea2e919'), // monday CRM Builds          <- "Create a CRM or project management tool"
    da95cfd02d01: implImg('234aab458452'), //   Integrations & Automation  <- "Eliminate manual work with automation."
    '506ff247a516': implImg('408c472900bc'), // Training & Enablement      <- "Get the entire team monday.com training."
    '5aa045abf5dc': img('image-70629c65b3a96a462cdaa6a62a689d342fdd00cf-1400x794-jpg'), // Data Migration <- a monday.com board
    aa5e42c479b1: img('image-5b13b8e795900da3c7aff7725d14d1d2f5852870-1128x707-webp'), // Managed Support & AI <- "AI agents in your workflow" (old partner page)
  }
  services.items = services.items.map((it) => ({ ...it, image: SHOTS[it._key] ?? it.image }))
  if (services.items.some((it) => !it.image)) throw new Error('services: a card has no screenshot')
  services.layout = 'cards3'
  services.sectionClass = 'cards-tight'
  services.tone = 'plain'

  // 6. monday.com products, 3x2 logo cards.
  const P = (key: string, title: string, body: string, logo: string) => ({
    _key: `mc26-prod-${key}`,
    _type: 'vcItem',
    title,
    body,
    logo: img(logo, `${title} logo`),
  })
  const products: Section = {
    _key: 'mc26-products',
    _type: 'vcProducts',
    layout: 'grid3',
    tone: 'alt',
    head: { _type: 'vcHead', badge: 'Products', heading: 'monday.com products *we implement.*', lead: 'Six products, one partner. We scope, build and support the whole monday.com suite.' },
    items: [
      P('crm', 'monday CRM', 'Track every lead, deal and client conversation, with complete pipeline visibility in one connected CRM.', refs.logo.crm),
      P('wm', 'monday Work Management', 'Run projects, resourcing and everyday operations from one workspace, with automations that keep everyone caught up on updates without chasing.', refs.logo.wm),
      P('service', 'monday Service', 'Handle support tickets, internal requests and SLAs from one service desk and portal, so customers and staff get answers faster.', refs.logo.svc),
      P('dev', 'monday Dev', "Connect your product, engineering and delivery teams' sprints, roadmaps and release tracking.", refs.logo.dev),
      P('ai', 'monday AI', 'Use AI to support faster decisions, from summaries and drafts to routing and updates, set up with sensible guardrails.', refs.logo.mark),
      P('enterprise', 'Enterprise workflows', 'Connect departments with standardised processes, governance and reporting, built for scale as your organisation grows.', refs.logo.mark),
    ],
  }

  // 7. Booking (the midnight band keeps its own tone). 8. Testimonials.
  const booking = pick(au, 'ba509c90fae8')
  const proof = tone(pick(au, '8154b4be0527'), 'plain')

  // 9. Implementation process: the AU section, now the implementation page's 3-phase bar cards.
  const steps = pick(au, '79a6111185e5') as Section & { head: Record<string, unknown> }
  const S = (n: string, bar: number, meta: string, title: string, body: string) => ({ _key: `mc26-step-${n}`, _type: 'vcStep', n, bar, meta, title, body, bullets: [] })
  steps.layout = 'steps'
  steps.tone = 'alt'
  steps.head = {
    _type: 'vcHead',
    badge: 'What to expect',
    heading: 'Our monday.com implementation process, *step by step.*',
    lead: "A fixed fee, clear steps and no surprises. Here's what happens in every stage, from the first call to go-live.",
  }
  steps.items = [
    S('01', 33, 'Phase 1 · Map', 'Discovery & Solution Design', "Mapping your workflows, operational gaps and technical requirements with a certified monday.com consultant, then designing boards, automations and dashboards around your team's real processes, not around a template. You get a fixed quote before any build begins."),
    S('02', 66, 'Phase 2 · Build', 'Workspace Build', 'Building your monday.com workspace with advanced boards, custom permissions, automations and integrations with the tools you already use.'),
    S('03', 100, 'Phase 3 · Adopt', 'Training & Adoption', 'Hands-on monday.com training for every end user, on-site or remote, anywhere in Australia, so the whole team is using monday.com from day one.'),
  ]

  // 10. Josh. No `leader`: the shared block is Josh (photo, "Managing Director · Fruition", the
  // Prior / Implementations / Markets facts and the two pills), exactly as in the reference.
  const lead: Section = { ...pick(cp, 'a17f5e7c7bf1'), _key: 'mc26-lead-josh', tone: 'plain' }

  // 11. Team grid without Josh, four per row.
  const team = pick(au, 'ebb5d0856b66') as Section & { members: { person: { _ref: string } }[] }
  team.members = team.members.filter((m) => m.person._ref !== 'team-josh')
  team.layout = 'full'
  team.sectionClass = 'team-4'
  team.tone = 'alt'

  // 12. Locations. 13. DIY vs consultants. 14. Mid-page CTA. 15. Partner status. 16. FAQ. 17. Closing.
  const coverage = tone(pick(au, '79a4b80c70da'), 'plain')
  const table = { ...pick(impl, 'eb3824f51126'), _key: 'mc26-diy-table', tone: 'alt' } as Section
  const audit = { ...pick(impl, '5f93441ace78'), _key: '19971b8d3d11', tone: 'plain' } as Section
  // The audit band takes the background of the section before it (grey after the table), so partner
  // status is white and the FAQ keeps its grey: no two grey bands touch.
  const status = { ...pick(cp, 'a1158ed7b938'), _key: 'mc26-partner-status', tone: 'plain' } as Section
  const faq = tone(pick(au, 'e6d955eb187b'), 'alt')
  const closing = pick(au, 'aae103cab8a2')

  return [hero, logos, video, cases, services, products, booking, proof, steps, lead, team, coverage, table, audit, status, faq, closing]
}

// ---------------------------------------------------------------- restore

async function restore(file: string) {
  const { docs, created } = JSON.parse(readFileSync(file, 'utf8')) as { docs: Doc[]; created: string[] }
  console.log(`restore ${docs.length} documents from ${file}: ${docs.map((d) => d._id).join(', ')}`)
  if (!APPLY) return console.log('Dry run. Pass --apply to write.')
  const tx = client.transaction()
  for (const d of docs) {
    const { _rev, _createdAt, _updatedAt, ...rest } = d as Doc & { _createdAt?: string; _updatedAt?: string }
    void _rev; void _createdAt; void _updatedAt
    tx.createOrReplace(rest as Doc)
  }
  for (const id of created ?? []) tx.delete(id)
  const res = await tx.commit()
  console.log(`restored, transaction ${res.transactionId}`)
}

// ---------------------------------------------------------------- main

async function main() {
  if (restoreIdx > 0) return restore(process.argv[restoreIdx + 1])
  if (STAGING && process.argv.includes('--delete')) {
    await client.delete(STAGING_ID)
    return console.log(`deleted ${STAGING_ID}`)
  }

  // The "before" state: the backup once it exists, otherwise the live documents.
  const live = await client.fetch<Doc[]>('*[_id in $ids]', { ids: [AU, IMPL, CP, SETTINGS] })
  const byId = (docs: Doc[], id: string) => docs.find((d) => d._id === id)
  const backup: { docs: Doc[]; created: string[] } | null = existsSync(BACKUP) ? JSON.parse(readFileSync(BACKUP, 'utf8')) : null
  const before = (id: string) => (backup ? byId(backup.docs, id) : undefined) ?? byId(live, id)
  const au = before(AU) as Doc & { sections: Section[] }
  const impl = before(IMPL) as Doc & { sections: Section[] }
  const cp = before(CP) as Doc & { sections: Section[] }
  if (!au || !impl || !cp) throw new Error('missing one of the three pages, live and in the backup')
  console.log(backup ? `before-state: ${BACKUP}` : 'before-state: live documents (no backup yet)')

  // Other published documents that link to a retired URL (siteSettings handled separately).
  const all = await client.fetch<Doc[]>('*[!(_type match "sanity.*") && !(_type match "system.*") && !(_id in path("drafts.**"))]')
  const linked = PAGE_ONLY ? [] : all.filter((d) => ![AU, IMPL, CP, SETTINGS].includes(d._id) && hasOld(d))
  const drafts = (await client.fetch<{ _id: string }[]>('*[_id in path("drafts.**")]{_id}')).map((d) => d._id)

  // Backup first (once): the three pages, siteSettings and every document this run will patch.
  if (APPLY && !backup) {
    mkdirSync('scripts/sanity-backups', { recursive: true })
    const docs = [au, impl, cp, byId(live, SETTINGS), ...linked].filter(Boolean) as Doc[]
    writeFileSync(BACKUP, JSON.stringify({ docs, created: [] }, null, 2))
    console.log(`backup: ${BACKUP} (${docs.length} documents)`)
  } else if (APPLY && backup) {
    // Documents not in the first backup (new links since) are added to it before they change.
    const known = new Set(backup.docs.map((d) => d._id))
    const extra = linked.filter((d) => !known.has(d._id))
    if (extra.length) {
      backup.docs.push(...extra)
      writeFileSync(BACKUP, JSON.stringify(backup, null, 2))
      console.log(`backup: added ${extra.length} document(s) to ${BACKUP}`)
    }
  }

  // Assets.
  if (!existsSync(POSTER_FILE)) throw new Error(`poster not found: ${POSTER_FILE}`)
  const poster = await upload(POSTER_FILE, 'poster-star-aviation.jpg')
  const logo: Record<string, string> = {}
  for (const l of LOGOS) logo[l.key] = await upload(APPLY || STAGING ? toPng(l.file, l.svg) : l.file, `monday-${l.key}-logo.png`)
  console.log(`assets: poster ${poster}; logos ${JSON.stringify(logo)}`)

  if (STAGING) {
    const { _rev, _createdAt, _updatedAt, ...rest } = au as Doc & { _createdAt?: string; _updatedAt?: string }
    void _rev; void _createdAt; void _updatedAt
    await client.createOrReplace({ ...rest, _id: STAGING_ID, path: '/mc26-staging', title: 'Staging copy (delete me)', sections: buildSections(au, impl, cp, { poster, logo }) })
    return console.log(`wrote ${STAGING_ID} (path /mc26-staging). Remove it with --staging --delete.`)
  }

  const tx = client.transaction()
  let changes = 0

  // 1. The page.
  const liveAu = byId(live, AU) as (Doc & { sections: Section[] }) | undefined
  if (!liveAu) throw new Error(`${AU} is not live`)
  const sections = buildSections(au, impl, cp, { poster, logo })
  console.log(`\n${AU}: ${liveAu.sections.length} -> ${sections.length} sections`)
  sections.forEach((s, i) => {
    const head = (s.head as { heading?: string } | undefined)?.heading ?? (s.heading as string | undefined) ?? ''
    const was = liveAu.sections.some((x) => x._key === s._key) ? 'update' : 'new   '
    console.log(`  ${String(i + 1).padStart(2)} ${was} ${s._key.padEnd(24)} ${s._type.padEnd(16)} ${String(s.tone ?? '-').padEnd(5)} ${head.slice(0, 60)}`)
  })
  const dropped = liveAu.sections.filter((x) => !sections.some((s) => s._key === x._key)).map((x) => `${x._key} (${x._type})`)
  console.log(`  dropped: ${dropped.join(', ') || 'none'}`)
  const strip = (v: unknown) => JSON.stringify(v, (key, val) => (key === '_rev' ? undefined : val))
  if (APPLY && strip(liveAu.sections) === strip(sections)) console.log('  page already in the target state')
  else {
    tx.patch(client.patch(AU).ifRevisionId(liveAu._rev).set({ sections }))
    changes++
  }

  if (!PAGE_ONLY) {
    // 2. Retire the two pages.
    for (const id of [IMPL, CP]) {
      if (byId(live, id)) {
        console.log(`delete ${id}`)
        tx.delete(id)
        changes++
      } else console.log(`${id}: already deleted`)
    }

    // 3. Navigation and footer.
    const settings = byId(live, SETTINGS)
    if (settings) {
      const set: Record<string, unknown> = {}
      for (const [field, value] of Object.entries(settings)) {
        if (field.startsWith('_')) continue
        const next = rewrite(dropImplLinks(value))
        if (JSON.stringify(next) !== JSON.stringify(value)) set[field] = next
      }
      if (Object.keys(set).length) {
        console.log(`siteSettings: ${Object.keys(set).join(', ')} (Implementation consultants links removed, monday.com partner links -> ${NEW})`)
        tx.patch(client.patch(SETTINGS).ifRevisionId(settings._rev).set(set))
        changes++
      } else console.log('siteSettings: nothing links to the retired pages')
    }

    // 4. Every other published document.
    for (const d of linked) {
      const set: Record<string, unknown> = {}
      for (const [field, value] of Object.entries(d)) {
        if (field.startsWith('_')) continue
        const next = rewrite(value)
        if (JSON.stringify(next) !== JSON.stringify(value)) set[field] = next
      }
      if (!Object.keys(set).length) continue
      console.log(`links ${d._id} (${d._type}): ${Object.keys(set).join(', ')}`)
      tx.patch(client.patch(d._id).ifRevisionId(d._rev).set(set))
      changes++
    }
    console.log(`drafts are left alone (${drafts.length} in the dataset)`)
  }

  if (!changes) return console.log('\nnothing to do')
  if (!APPLY) return console.log(`\nDry run: ${changes} change(s). Pass --apply to write.`)
  const res = await tx.commit({ visibility: 'sync' })
  console.log(`\ncommitted transaction ${res.transactionId} (${changes} change(s))`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
