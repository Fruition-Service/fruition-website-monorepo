/**
 * /implementation-packages (vcPage-pricing): Josh Jebathilak's video review, 17 Dec 2026,
 * the same set PR #584 put on the AU, UK, US and SEA monday partner ad pages.
 *
 *   - Training & Optimisation: 5 hours at A$250/hr, from A$1,250 (A$2,500 on-site).
 *   - Lock-Step: from A$4,500 (A$9,000 on-site), was US$5,000.
 *   - Deployed Engineer renamed Monthly Support, from A$550 per month, was US$6,500.
 *   - Remote / On-site toggle (on-site doubles the hours on the one-time packages).
 *   - "See more on this package" dropdown under each card.
 *   - Tool agnostic copy: no "boards", no monday-only wording in the package copy.
 *   Prices are written in AUD ("A$..."), so every market sees the converted figure
 *   through the site currency kit, exactly as on the ad pages.
 *
 *   npx tsx scripts/vc/impl-packages-video-feedback-2026-12.ts            # dry run
 *   npx tsx scripts/vc/impl-packages-video-feedback-2026-12.ts --apply    # backup, then write
 *   npx tsx scripts/vc/impl-packages-video-feedback-2026-12.ts --restore <backup.json>
 *
 * Needs the Version C price card fields (priceOnsite, moreLabel, moreBody, moreBullets,
 * deliveryToggle) deployed first: Sanity stores them either way, but the page only
 * renders them once the renderer in src/components/vc/sections/core.tsx is live.
 * Also updates the FAQ answers (faqItem-vc-*) that quote the old packages.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@sanity/client'
import { config } from 'dotenv'

config({ path: '.env.local', quiet: true })
const APPLY = process.argv.includes('--apply')
const restoreIdx = process.argv.indexOf('--restore')
const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  apiVersion: '2024-10-01',
  token: process.env.SANITY_WRITE_TOKEN,
  useCdn: false,
})

const PAGE = 'vcPage-pricing'
const PKG = '073c71278d1c' // vcPriceCards, anchor "packages"
const MATRIX = 'pagespecific-pricing-package-matrix'
type Obj = Record<string, any>

const cta = (label: string) => ({ _type: 'vcCta', arrow: true, href: '#book', label, style: 'primary' })

const CARDS: Record<string, Obj> = {
  '8ff6e590d02e': {
    kicker: 'Reset and train',
    title: 'Training & Optimisation',
    meta: '1 team · up to 25 users',
    price: 'A$1,250',
    priceOnsite: 'A$2,500',
    unit: 'one-time',
    best: 'teams whose workflows, automations or adoption need a reset, on the tools you already run.',
    bullets: ['5 hours of hands-on help, one block or split', 'A discovery session plus a team masterclass', 'Your existing automations and dashboards tuned up'],
    moreLabel: 'See more on this package',
    moreBody:
      'Five hours with a consultant, spent however your team gets the most value: a discovery session to map how work really runs, a masterclass for the whole team, and the fixes that follow. Remote over Teams or Zoom, or on-site in your office with double the time, 10 hours for A$2,500.',
    moreBullets: [
      'Discovery session: your current workflow, mapped and agreed',
      'Up to 5 processes reviewed and cleaned up',
      'Up to 10 automations tuned or rebuilt',
      '2 live training sessions, users and admins',
      'Written handover with the next steps in priority order',
    ],
  },
  '904300c825d8': {
    kicker: 'We build and deploy together',
    title: 'Lock-Step',
    meta: '1-2 teams · up to 50 users',
    price: 'A$4,500',
    priceOnsite: 'A$9,000',
    unit: 'one-time',
    best: 'new rollouts and rebuilds of the department workflows your business runs on.',
    bullets: ['1-2 department workflows mapped and built', 'Up to 8 processes built, 2 live dashboards', 'Up to 15 automations plus 1 integration'],
    moreLabel: 'See more on this package',
    moreBody:
      'We build alongside your team, agree the design before anything is configured, then deploy with you: 4 build sessions, 3 training sessions and 30 days of go-live support. Remote, or on-site with double the time, A$9,000.',
    moreBullets: [
      '1-2 department workflows mapped end to end',
      'Solution design signed off before the build',
      'Up to 8 processes and 2 dashboards built',
      'Up to 15 automations and 1 integration',
      '1 data import, for example from spreadsheets or a legacy CRM',
      '3 training sessions: users, champions and admins',
      '30 days of go-live support, then a handover and admin guide',
    ],
  },
  '05f9b51fa2c3': {
    kicker: 'Ongoing, embedded',
    title: 'Monthly Support',
    meta: 'Multiple teams · up to 250 users',
    price: 'A$550',
    unit: 'per month',
    best: 'organisations whose processes keep changing and want an expert on call, without hiring one.',
    bullets: ['A named consultant on your account', 'Change requests back in 2 business days', 'A roadmap review every month'],
    moreLabel: 'See more on this package',
    moreBody:
      'A monthly retainer instead of a project: a named forward deployed consultant who already knows your systems, picking up the changes as they come. Delivered remotely in your working hours.',
    moreBullets: [
      'A named forward deployed consultant',
      'Ongoing builds, automations and integrations',
      'Change requests handled within 2 business days',
      'Monthly roadmap review with your stakeholders',
      'Living documentation, updated as you change',
    ],
  },
}
const CTA_LABEL: Record<string, string> = { '8ff6e590d02e': 'Get started', '904300c825d8': 'Get quote', '05f9b51fa2c3': 'Get your options' }

/** Exact-string swaps over the whole page JSON (anywhere the old figures or names appear). */
const SWAPS: Array<[string, string]> = [
  ['Three monday.com packages from $2,500 one-time, $5,000 one-time and $6,500 per month', 'Three implementation packages from A$1,250 one-time, A$4,500 one-time and A$550 per month'],
  ['monday.com implementation from $2,500, AI consulting', 'implementation packages from A$1,250, AI consulting'],
  ['>$2,500</text>', '>A$1,250</text>'],
  ['Training & Optimisation (from $2,500 one-time) · Lock-Step (from $5,000 one-time) · Deployed Engineer (from $6,500 per month)', 'Training & Optimisation (from A$1,250 one-time) · Lock-Step (from A$4,500 one-time) · Monthly Support (from A$550 per month)'],
  ['AI, Atlassian, HubSpot and automation prices are set in AUD and monday.com packages in USD; this page shows them', 'AI, Atlassian, HubSpot and automation prices are set in AUD and so are the implementation packages; this page shows them'],
  ['Starting prices for every service. monday.com packages are set in USD and everything else in AUD, shown here in your currency', 'Starting prices for every service, set in AUD and shown here in your currency'],
  ['Packages sized by team, each with a fixed price agreed before work starts. Set in USD and shown in your currency; licences are paid to monday.com.', 'Packages sized by team, each with a fixed price agreed before work starts. Remote or on-site, on any tool. Set in AUD and shown in your currency; software licences are paid to the provider.'],
  ['One package is purchased per monday.com product. monday.com licences are paid separately to monday.com.', 'One package is purchased per product. Software licences are paid separately to the provider.'],
  ['a clear path to a Deployed Engineer or ad-hoc help', 'a clear path to Monthly Support or ad-hoc help'],
  ['Boards, columns, views, dashboards, forms and permissions built to the agreed design, using monday.com\'s native features first.', 'Workflows, dashboards, forms and permissions built to the agreed design, using the platform\'s native features first.'],
  ['Fruition\'s implementation services, one package per monday.com product. Licences are billed separately by monday.com.', 'Fruition\'s implementation services, one package per product. Software licences are billed separately by the provider.'],
]
// "monday.com implementation packages, *sized to your team*" stays; the lede and matrix go tool agnostic.
const HEAD = {
  heading: 'Implementation packages, *sized to your team*',
  lead: 'Three ways to work with us, sized by team and priced per engagement. Remote or on-site, on monday.com, Claude, OpenAI or your CRM: pick the one that fits and your exact fee is confirmed in writing before we start.',
}
const MATRIX_HEAD = { heading: "What's included in *each implementation package*" }
const MATRIX_COLS = ['Training & Optimisation', 'Lock-Step', 'Monthly Support']
const MATRIX_CELLS: Array<[string, string]> = [
  ['Review of current boards and workflows', 'Review of current workflows'],
  ['Up to 5 boards cleaned up', 'Up to 5 processes cleaned up'],
  ['Up to 8 boards + 2 dashboards built', 'Up to 8 processes + 2 dashboards built'],
  ['New boards and dashboards each month', 'New processes and dashboards each month'],
  ['Boards and dashboards', 'Processes and dashboards'],
]
const SERVICE_ROWS: Record<string, { name?: string; note?: string; price: string }> = {
  '54559afc336c': { price: 'A$1,250', note: '1 team, up to 25 users, one-time' },
  e1ae3fa6b70e: { price: 'A$4,500' },
  '190ebebbc3a1': { name: 'Monthly Support', price: 'A$550' },
}

const FAQ: Record<string, string> = {
  'faqItem-vc-d6429d3124':
    'An implementation with Fruition costs from A$1,250 one-time for Training & Optimisation (1 team, up to 25 users), from A$4,500 one-time for a Lock-Step build (1-2 teams, up to 50 users), or from A$550 per month for Monthly Support (multiple teams, up to 250 users). On-site doubles the hours on the one-time packages. Prices are set in AUD, shown here in your currency, and fixed before work starts. Software licences are paid separately.',
  'faqItem-vc-0b48cd1a28':
    'Lock-Step includes mapping of 1-2 workflows, a signed-off solution design, up to 8 processes and 2 dashboards, up to 15 automations, 1 integration and 1 data import, 4 build sessions with your team, 3 training sessions, handover and admin documentation, and 30 days of go-live support.',
  'faqItem-vc-0c7571e683':
    'Choose Training & Optimisation if you already have your tools in place and need workflows, automations and adoption fixed for one team. Choose Lock-Step if you are rolling out a platform or rebuilding a core workflow for up to 50 users. Choose Monthly Support if several teams need ongoing builds, integrations and change requests.',
  'faqItem-vc-1bdfc9ec6e':
    'Rollouts above 250 users, or across several departments and products, are scoped as an enterprise implementation. We combine a Lock-Step build per department with Monthly Support for ongoing change, and quote it after a free system audit.',
  'faqItem-vc-649744e073':
    'Monthly Support starts at A$550 per month and gives you a named Fruition consultant for ongoing builds, automations, integrations and admin support. Change requests are handled within 2 business days, with a monthly roadmap review. Pricing scales with the number of teams and users supported.',
  'faqItem-vc-8b82be9c41':
    'Lock-Step includes 1 integration and 1 data import, for example from spreadsheets or a legacy CRM. Monthly Support includes integrations and migrations on an ongoing basis. Larger migrations, such as moving from Salesforce or HubSpot to monday CRM, are scoped and quoted separately.',
  'faqItem-vc-9cf16bcaae':
    "No. Fruition's implementation pricing covers consulting, configuration, integrations and training. Software licences are purchased separately from the provider, and we can advise on the right plan during your free system audit.",
  'faqItem-vc-a4bcd55ea9':
    'A Fruition implementation follows five steps: 1. discovery and process mapping, 2. configuration of workflows, dashboards and permissions, 3. data migration and integrations, 4. role-based training, and 5. go-live and ongoing support. The solution design is signed off before anything is built.',
  'faqItem-vc-p-87db2961f5':
    'Training & Optimisation is typically completed in 1-2 weeks. A Lock-Step implementation of one or two workflows typically takes 3-6 weeks from discovery to go-live, followed by 30 days of go-live support. Monthly Support works with you month to month, with change requests handled within 2 business days.',
  'faqItem-vc-fe0f748bbc':
    'Yes. Prices on this page are set in AUD and shown in your currency; you can change it in the site footer. Fruition has local rates for Australia & NZ, South-East Asia, India & UAE and UK & Europe, delivered by consultants in your time zone.',
}
const FAQ_QUESTIONS: Record<string, string> = {
  'faqItem-vc-d6429d3124': 'How much does an implementation cost?',
  'faqItem-vc-0b48cd1a28': 'What is included in the A$4,500 Lock-Step package?',
  'faqItem-vc-649744e073': 'How does Monthly Support pricing work?',
}

function swapAll(json: string, report: string[]): string {
  let out = json
  for (const [from, to] of SWAPS) {
    const f = JSON.stringify(from).slice(1, -1)
    const t = JSON.stringify(to).slice(1, -1)
    if (out.includes(f)) out = out.split(f).join(t)
    else report.push(`no match: ${from.slice(0, 70)}`)
  }
  return out
}

async function main() {
  if (restoreIdx > 0) {
    const doc = JSON.parse(readFileSync(process.argv[restoreIdx + 1], 'utf8'))
    await client.createOrReplace(doc)
    console.log(`restored ${doc._id} rev ${doc._rev}`)
    return
  }
  const doc = await client.getDocument(PAGE)
  if (!doc) throw new Error(`${PAGE} not found`)
  const report: string[] = []
  const sections = structuredClone(doc.sections) as Obj[]

  const pkg = sections.find((s) => s._key === PKG)
  if (!pkg) throw new Error('packages section missing')
  pkg.head = { ...pkg.head, ...HEAD }
  pkg.deliveryToggle = true
  pkg.deliveryNote = 'On-site doubles the hours on the one-time packages'
  for (const it of pkg.items as Obj[]) {
    const c = CARDS[it._key]
    if (!c) throw new Error(`unexpected card ${it._key}`)
    for (const k of ['priceOnsite']) delete it[k]
    Object.assign(it, c, { cta: { ...it.cta, ...cta(CTA_LABEL[it._key]) } })
  }
  const matrix = sections.find((s) => s._key === MATRIX)
  if (matrix) {
    matrix.head = { ...matrix.head, ...MATRIX_HEAD }
    matrix.columns = MATRIX_COLS
  } else report.push('matrix section missing')
  for (const s of sections) {
    if (s._type !== 'vcServices') continue
    for (const tab of s.tabs ?? []) {
      if (tab.label !== 'monday.com') continue
      tab.from = 'A$1,250'
      for (const r of tab.rows ?? []) Object.assign(r, SERVICE_ROWS[r._key] ?? {})
    }
  }
  // Price cards in the "by service" grid: the monday.com card.
  for (const s of sections) {
    if (s._type !== 'vcPriceCards' || s._key === PKG) continue
    for (const it of s.items ?? []) if (it.title === 'monday.com implementation') it.price = 'A$1,250'
  }

  let json = JSON.stringify(sections)
  for (const [from, to] of MATRIX_CELLS) json = json.split(JSON.stringify(from)).join(JSON.stringify(to))
  json = swapAll(json, report)
  const next = JSON.parse(json) as Obj[]

  const left = (json.match(/Deployed Engineer|US\$2,500|US\$6,500|\$6,500/g) ?? []).length
  console.log(`page: old names or prices still present: ${left}`)
  for (const r of report) console.log('  ' + r)

  const faqDocs = (await client.fetch(`*[_id in $ids]`, { ids: Object.keys(FAQ) })) as Obj[]
  const faqNext = faqDocs.map((f) => {
    const answer = structuredClone(f.answer) as Obj[]
    const block = answer[0]
    block.children = [{ ...(block.children?.[0] ?? { _type: 'span', marks: [] }), _key: block.children?.[0]?._key ?? 'a1', text: FAQ[f._id] }]
    return { id: f._id, rev: f._rev, answer: [block], question: FAQ_QUESTIONS[f._id] }
  })
  console.log(`faq items found: ${faqNext.length} of ${Object.keys(FAQ).length}`)
  if (!APPLY) return console.log('\ndry run; pass --apply to write')

  mkdirSync('scripts/sanity-backups', { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backup = `scripts/sanity-backups/impl-packages-video-feedback-${stamp}.json`
  writeFileSync(backup, JSON.stringify(doc, null, 2))
  writeFileSync(backup.replace('.json', '-faq.json'), JSON.stringify(faqDocs, null, 2))
  console.log(`backup ${backup}`)
  const res = await client.patch(PAGE).ifRevisionId(doc._rev).set({ sections: next }).commit()
  console.log(`written ${res._id} rev ${res._rev}`)
  for (const f of faqNext) {
    const set: Obj = { answer: f.answer }
    if (f.question) set.question = f.question
    const r = await client.patch(f.id).ifRevisionId(f.rev).set(set).commit()
    console.log(`written ${r._id} rev ${r._rev}`)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
