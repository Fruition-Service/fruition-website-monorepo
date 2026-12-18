/**
 * /implementation-packages copy and structured data.
 *
 * Source: Josh Jebathilak's redesign (14 Oct 2026, "implementation-packages.html")
 * plus the 27 Oct 2026 review: three price cards with a "See what's included"
 * fold-out holding the comparison table, the booking CTA directly below the
 * packages, blue CTAs, no package hours.
 *
 * 30 Oct 2026: editors (Vadim) edit this page in Sanity again, in the
 * singleton `implementationPackagesPage`, or with the inline editor. The
 * constants here are the defaults Sanity was seeded from and the fallback for
 * any blank field (scripts/seed-implementation-packages.ts). The visible page
 * and the JSON-LD @graph both read the merged PageContent, so they cannot
 * disagree. Prose that quotes a price (hero answer, FAQs) is plain text in
 * Sanity: change it there together with the package price.
 *
 * Copy is Josh's, verbatim, except numeric ranges ("1-2 teams") which use a
 * hyphen instead of an en dash, and empty table cells, which read "Not included".
 *
 * 28 Oct 2026 (Edward): the page became Fruition's pricing page. /pricing
 * redirects here, and SERVICE_PRICES lists the starting price of every other
 * service line. Those figures are not new: each one is the "engagements start
 * at" answer already published in that service page's FAQ
 * (src/data/practicePages/*.ts). Change a price there and here together.
 */

export const PAGE_PATH = "/implementation-packages"
export const SITE_URL = "https://www.fruitionservices.io"
export const PAGE_URL = `${SITE_URL}${PAGE_PATH}`

export const SEO_TITLE = "Pricing: monday.com Implementation Packages & Services | Fruition"
export const SEO_DESCRIPTION =
  "Fruition pricing: implementation packages from A$1,250, plus published starting prices for AI consulting, Atlassian, HubSpot, automation and integrations."
export const DATE_MODIFIED = "2026-12-17"

export const PHONE_DISPLAY = "+61 483 955 931"
export const PHONE_HREF = "tel:+61483955931"

/* ------------------------------------------------------------------ */
/*  Packages: the single source for every price on the page            */
/* ------------------------------------------------------------------ */

export type PackageId = "training" | "lockstep" | "support"

export interface ImplementationPackage {
  id: PackageId
  tag: string
  name: string
  team: string
  /** AUD, the currency the packages are set in (Josh's 17 Dec 2026 review). The site currency kit converts it per market. */
  basePriceAud: number
  /** AUD with on-site delivery (double the hours); one-time packages only. */
  onsitePriceAud?: number
  cadence: "one-time" | "per month"
  bestFor: string
  highlights: string[]
  ctaLabel: string
  /** Offer description for the JSON-LD OfferCatalog. */
  offerDescription: string
  offerServiceName: string
}

export const PACKAGES: ImplementationPackage[] = [
  {
    id: "training",
    tag: "Reset and train",
    name: "Training & Optimisation",
    team: "1 team · up to 25 users",
    basePriceAud: 1250,
    onsitePriceAud: 2500,
    cadence: "one-time",
    bestFor: "teams whose workflows, automations or adoption need a reset, on the tools you already run.",
    highlights: [
      "5 hours of hands-on help, one block or split",
      "A discovery session plus a team masterclass",
      "Your existing automations and dashboards tuned up",
    ],
    ctaLabel: "Get started",
    offerDescription:
      "One-time, 1 team up to 25 users: 5 hours with a consultant, remote or on-site (double the hours), covering a discovery session, up to 5 processes reviewed, up to 10 automations tuned, 2 training sessions and a handover guide.",
    offerServiceName: "Training & Optimisation",
  },
  {
    id: "lockstep",
    tag: "We build and deploy together",
    name: "Lock-Step",
    team: "1-2 teams · up to 50 users",
    basePriceAud: 4500,
    onsitePriceAud: 9000,
    cadence: "one-time",
    bestFor: "new rollouts and rebuilds of the department workflows your business runs on.",
    highlights: [
      "1-2 department workflows mapped and built",
      "Up to 8 processes built, 2 live dashboards",
      "Up to 15 automations plus 1 integration",
    ],
    ctaLabel: "Get quote",
    offerDescription:
      "We build and deploy together. One-time, 1-2 teams up to 50 users: 1-2 workflows, up to 8 processes and 2 dashboards, up to 15 automations, 1 integration, 3 training sessions and 30 days of go-live support.",
    offerServiceName: "Lock-Step implementation",
  },
  {
    id: "support",
    tag: "Ongoing, embedded",
    name: "Monthly Support",
    team: "Multiple teams · up to 250 users",
    basePriceAud: 550,
    cadence: "per month",
    bestFor:
      "organisations whose processes keep changing and want an expert on call, without hiring one.",
    highlights: [
      "A named consultant on your account",
      "Change requests back in 2 business days",
      "A roadmap review every month",
    ],
    ctaLabel: "Get your options",
    offerDescription:
      "Monthly, multiple teams up to 250 users: a named forward deployed consultant for ongoing builds, automations and integrations, change requests within 2 business days and monthly roadmap reviews.",
    offerServiceName: "Monthly Support",
  },
]

/** "A$1,250": every package figure is AUD, the crawler-visible default and the JSON-LD figure. */
export function packageAud(n: number): string {
  return `A$${n.toLocaleString("en-US")}`
}

const [TRAINING, LOCKSTEP, SUPPORT] = PACKAGES

/** One row of the comparison table. `null` renders as "Not included". */
export interface CompareRow {
  label: string
  cells: [string | null, string | null, string | null]
}

export const COMPARE_ROWS: CompareRow[] = [
  { label: "Team size", cells: ["1 team, up to 25 users", "1-2 teams, up to 50 users", "Multiple teams, up to 250 users"] },
  { label: "Best for", cells: ["Existing accounts that need a reset", "New rollouts and core rebuilds, built and deployed together", "Continuous change and scale"] },
  { label: "Process mapping", cells: ["Review of current workflows", "1-2 workflows mapped end to end", "Every new workflow, as needed"] },
  { label: "Solution design", cells: ["Written recommendations", "✓ Signed off before build", "✓ For each new build"] },
  { label: "Processes and dashboards", cells: ["Up to 5 processes cleaned up", "Up to 8 processes + 2 dashboards built", "New processes and dashboards each month"] },
  { label: "Automations", cells: ["Up to 10 optimised", "Up to 15 built", "✓ Ongoing"] },
  { label: "Integrations and data migration", cells: [null, "1 integration + 1 data import", "✓ Ongoing"] },
  { label: "Working sessions", cells: ["1 discovery session", "4 build sessions with your team", "Weekly check-in"] },
  { label: "Training", cells: ["2 sessions (users and admins)", "3 sessions (users, champions, admins)", "✓ As teams and roles change"] },
  { label: "Go-live support", cells: [null, "30 days after go-live", "✓ Ongoing"] },
  { label: "Admin support and change requests", cells: [null, null, "✓ Within 2 business days"] },
  { label: "Documentation", cells: ["✓ Handover guide", "✓ Handover and admin guide", "✓ Living documentation"] },
  { label: "Roadmap reviews", cells: [null, null, "✓ Monthly"] },
]

/* ------------------------------------------------------------------ */
/*  Everything else Fruition sells: published starting prices          */
/* ------------------------------------------------------------------ */

/** Starting price of one service, as published in its page's FAQ. */
export interface ServicePrice {
  name: string
  href: string
  /** AUD, the figure the service page publishes. */
  fromAud: number
}

export interface ServiceGroup {
  id: "ai" | "atlassian" | "hubspot" | "automation"
  eyebrow: string
  heading: string
  lead: string
  href: string
  linkLabel: string
  items: ServicePrice[]
}

export const SERVICE_PRICES: ServiceGroup[] = [
  {
    id: "ai",
    eyebrow: "AI consulting and agents",
    heading: "AI strategy, agents and automation",
    lead: "Strategy, governance and production AI agents on OpenAI and Anthropic Claude, priced per phase.",
    href: "/ai-consulting",
    linkLabel: "AI consulting",
    items: [
      { name: "AI consulting", href: "/ai-consulting", fromAud: 24500 },
      { name: "AI agent development", href: "/ai-consulting/agent-development", fromAud: 35000 },
      { name: "RAG knowledge systems", href: "/ai-consulting/rag-knowledge-systems", fromAud: 35000 },
      { name: "AI governance and compliance", href: "/ai-consulting/governance-and-compliance", fromAud: 18000 },
      { name: "AI marketing automation", href: "/ai-consulting/marketing-automation", fromAud: 18000 },
      { name: "AI sales and outbound", href: "/ai-consulting/sales-outbound", fromAud: 18000 },
      { name: "AI customer service", href: "/ai-consulting/customer-service", fromAud: 18000 },
      { name: "AI operations and back office", href: "/ai-consulting/operations-back-office", fromAud: 18000 },
    ],
  },
  {
    id: "atlassian",
    eyebrow: "Atlassian",
    heading: "Jira, Confluence and Jira Service Management",
    lead: "Implementation, optimisation and migration through our Atlassian Platinum Partner practice.",
    href: "/atlassian-consulting",
    linkLabel: "Atlassian consulting",
    items: [
      { name: "Atlassian consulting", href: "/atlassian-consulting", fromAud: 12000 },
      { name: "Jira implementation and optimisation", href: "/atlassian-consulting#jira", fromAud: 12000 },
      { name: "Confluence knowledge systems", href: "/atlassian-consulting#confluence", fromAud: 10000 },
      { name: "Jira Service Management", href: "/atlassian-consulting#jsm", fromAud: 12000 },
      { name: "Jira to monday.com migration", href: "/atlassian-consulting#migration", fromAud: 15000 },
    ],
  },
  {
    id: "hubspot",
    eyebrow: "HubSpot",
    heading: "HubSpot implementation, Breeze AI and integration",
    lead: "HubSpot builds, Breeze AI and the hand-off between HubSpot and monday.com.",
    href: "/hubspot-consulting",
    linkLabel: "HubSpot consulting",
    items: [
      { name: "HubSpot implementation", href: "/hubspot-consulting#implementation", fromAud: 12000 },
      { name: "HubSpot Breeze AI", href: "/hubspot-consulting#breeze-ai", fromAud: 8000 },
      { name: "monday.com and HubSpot integration", href: "/hubspot-consulting#integration", fromAud: 8000 },
      { name: "HubSpot to monday.com migration", href: "/hubspot-consulting#migration", fromAud: 12000 },
    ],
  },
  {
    id: "automation",
    eyebrow: "Automation and integrations",
    heading: "Integrations, Make, Zapier and telephony",
    lead: "Connecting monday.com, your CRM and the rest of your stack, from a single Zap to a full integration layer.",
    href: "/integrations",
    linkLabel: "Integrations",
    items: [
      { name: "Integrations", href: "/integrations", fromAud: 6000 },
      { name: "Make automation", href: "/partnerships/make-partners", fromAud: 4000 },
      { name: "Zapier", href: "/integrations/zapier", fromAud: 3000 },
      { name: "Aircall integration", href: "/partnerships/aircall-partner", fromAud: 4000 },
      { name: "Twilio", href: "/integrations/twilio", fromAud: 5000 },
    ],
  },
]

/** "A$12,000": every SERVICE_PRICES figure is AUD. */
export function aud(n: number): string {
  return `A$${n.toLocaleString("en-US")}`
}

/** Lowest starting price in a group, for the overview cards. */
export function groupFrom(g: ServiceGroup): number {
  return Math.min(...g.items.map((i) => i.fromAud))
}

export const OVERVIEW = {
  eyebrow: "Pricing at a glance",
  heading: "What Fruition costs, by service",
  lead: "Starting prices for every service line. Every package and service is priced in AUD and shown in your currency, with local pricing in each region.",
  mondayTitle: "Implementation packages",
  mondayNote: "Three fixed-scope packages",
  groupNote: "Fixed-fee initial phase",
  licencesTitle: "Software licences",
  licencesNote: "Software licences bought through Fruition",
  licencesPrice: "Quoted per vendor",
  from: "From",
  view: "See prices",
}

export const SERVICES_INTRO = {
  eyebrow: "Services pricing",
  heading: "Starting prices for everything else we build",
  lead: "Each service starts with a structured initial phase at a fixed fee. Mid-scope projects are quoted after a scoping call.",
  priceCaption: "Initial phase, from",
  footnote:
    "Prices in AUD. We serve Australia (AUD), the UK (GBP) and the US (USD) with local pricing in each region. Software licences are paid separately.",
}

export const LICENCES = {
  eyebrow: "Software licences",
  heading: "Buying monday.com, Atlassian or HubSpot licences?",
  body: "Licences are separate from our service fees. As a certified partner we can source, renew and consolidate them for you.",
  cta: "Licence procurement",
  href: "/licence-procurement",
}

export const HOW_PRICING_WORKS = {
  eyebrow: "How our pricing works",
  heading: "No hourly surprises",
  items: [
    { title: "Fixed fee per phase", body: "Every package and initial phase has a fixed price, agreed in writing before work starts." },
    { title: "Scoped after a call", body: "Mid-scope and enterprise projects are quoted after a free scoping call or system audit." },
    { title: "Local pricing", body: "Consultants and pricing for Australia & NZ, South-East Asia, India & UAE, UK & Europe and US & Canada." },
    { title: "Licences billed separately", body: "monday.com, Atlassian and HubSpot seats are paid to the vendor, or through our licence procurement service." },
  ],
}

/* ------------------------------------------------------------------ */
/*  Hero                                                               */
/* ------------------------------------------------------------------ */

export const HERO = {
  eyebrow: "Pricing · monday.com · Atlassian · HubSpot · AI · Automation",
  h1Before: "Fruition pricing: ",
  h1Accent: "published up front",
  h1After: ", fixed before work starts.",
  /** Answer-first summary: the WebPage speakable selector points at it. */
  answer: `Three implementation packages from ${packageAud(TRAINING.basePriceAud)} one-time, ${packageAud(LOCKSTEP.basePriceAud)} one-time and ${packageAud(SUPPORT.basePriceAud)} per month, and a fixed-fee first phase for every AI, Atlassian, HubSpot and automation project.`,
  /** No longer shown in the hero (Nikki's 3 Nov 2026 review cut it to one sentence); kept for Studio. */
  lead: "Every engagement is priced per phase and agreed in writing before anything is built. Pick a package, or start with a free 30-minute system audit and we'll recommend one.",
  /** Short proof points under the credentials, one line on desktop. */
  bullets: [
    "Fixed price per phase",
    "Process mapped before build",
    "Local pricing in AU, UK, US & Asia",
  ],
  /** Credential tiles: "Practice · status". The text before " · " is the tile title. */
  chips: [
    "monday.com · Platinum Partner",
    "Atlassian · Partner",
    "HubSpot · Partner",
    "AI · OpenAI & Anthropic partner",
    "Automation · Make & n8n partner",
    "2026 Rising Star · NSW Gov ICT SCM0020",
  ],
  jumpLabel: "Jump to",
}

export const FORM = {
  heading: "Book a free 30-minute system audit",
  intro:
    "We map your workflow, spot the automation wins and recommend the right implementation package. No obligation.",
  industries: ["Construction & trades", "Government", "Manufacturing", "Professional services", "Real estate & property", "Marketing & agencies", "Retail", "Other"],
  /** One platform-neutral select (replaced the monday.com plan and product selects, 3 Nov 2026). */
  helpOptions: ["monday.com", "Atlassian / Jira", "HubSpot", "AI & agents", "Automation & integrations", "Not sure"],
  regions: ["Australia & NZ", "South-East Asia", "India & UAE", "UK & Europe", "US & Canada"],
  submit: "Book my system audit",
  footnote: "Reply within one business day, in your time zone.",
  thanksHeading: "Thanks, we've got it.",
  thanks:
    "A Fruition monday.com consultant will email you within one business day to book your audit.",
}

export const LOGOS = [
  { src: "https://cdn.sanity.io/images/bt6nb58h/production/034c0b291272f680c860dc42ac88d17776d2f356-900x248.png?w=260&fit=max&auto=format", alt: "Telstra", width: 124, height: 34 },
  { src: "https://cdn.sanity.io/images/bt6nb58h/production/ae132b4ca3b3c0a8d8494b5b83b31f7f2ba2478c-354x206.png?w=260&fit=max&auto=format", alt: "Reserve Bank of Australia", width: 58, height: 34 },
  { src: "https://cdn.sanity.io/images/bt6nb58h/production/81985272b636b9b5ea67500e58ba32665bfd027e-900x207.png?w=260&fit=max&auto=format", alt: "CSIRO", width: 130, height: 30 },
  { src: "https://cdn.sanity.io/images/bt6nb58h/production/a76238ed023b45602730a252c456f248216a4664-259x280.png?w=260&fit=max&auto=format", alt: "Transport for NSW", width: 32, height: 34 },
  { src: "https://cdn.sanity.io/images/bt6nb58h/production/f7d89f47cc4927d8c57031744dc8e311370bb591-640x437.png?w=260&fit=max&auto=format", alt: "SBS", width: 50, height: 34 },
  { src: "https://cdn.sanity.io/images/bt6nb58h/production/9435fce8d10d7491b53c702de6cbf0d50e5e508f-899x344.png?w=260&fit=max&auto=format", alt: "Specsavers", width: 89, height: 34 },
]

export const AT_A_GLANCE: Array<[string, string]> = [
  ["Company", "Fruition Services"],
  ["monday.com status", "monday.com Platinum Partner"],
  ["Other partnerships", "Atlassian partner · OpenAI partner · Anthropic Claude partner"],
  ["Recognition", "2026 Rising Star awards · Finalist, 2026 Australian AI Awards · NSW Government ICT Services Scheme (SCM0020, Advanced)"],
  ["Clients", "900+ small and mid-sized organisations"],
  ["Implementation packages", PACKAGES.map((p) => `${p.name} (from ${packageAud(p.basePriceAud)} ${p.cadence})`).join(" · ")],
  ["Other services", SERVICE_PRICES.map((g) => `${g.eyebrow} (from ${aud(groupFrom(g))})`).join(" · ")],
  ["monday.com products", "Work Management, monday CRM, monday Service, monday dev, monday AI and Vibe apps"],
  ["Regions", "Australia & NZ, South-East Asia, India & UAE, UK & Europe, US & Canada"],
  ["Approach", "Process before platform: map and agree the process, then design, build, train and hand over"],
]

export const PACKAGES_INTRO = {
  eyebrow: "Implementation pricing",
  heading: "Implementation packages, sized to your team",
  lead: "Three ways to work with us, sized by team and priced per engagement. Remote or on-site, on monday.com, Claude, OpenAI or your CRM: pick the one that fits and your exact fee is confirmed in writing before we start.",
  enterprise: "More than 250 users or several departments? We scope enterprise rollouts separately.",
  enterpriseCta: "Get quote",
  compareHeading: "What's included in each implementation package",
  compareToggle: "See what's included",
  footnote:
    "One package is purchased per product. Software licences are paid separately to the provider.",
}

export const CTA = {
  eyebrow: "Not sure which one you need?",
  heading: "Get a fixed price for your project",
  headingAccent: "fixed price",
  body: "Book a free 30-minute system audit. We'll map your workflow, spot the automation wins and recommend the package to get there.",
  primary: "Book a free system audit",
  secondary: `Call ${PHONE_DISPLAY}`,
}

export const METHOD = {
  eyebrow: "Our implementation method",
  heading: "How a Fruition monday.com implementation runs",
  lead: "The same five stages sit behind every package. Training & Optimisation compresses them; Lock-Step and Monthly Support run each one in full.",
  steps: [
    { title: "Discovery and process analysis", body: "We map team structures, current tools and the steps people actually follow, then agree the future process with the people who run it." },
    { title: "Configuration and customisation", body: "Workflows, dashboards, forms and permissions built to the agreed design, using the platform's native features first." },
    { title: "Data migration and integration", body: "Data moved from spreadsheets or legacy tools, and integrations set up to systems such as Xero, HubSpot, Salesforce, Outlook, Slack or Jira." },
    { title: "Training and onboarding", body: "Role-based training for end users, champions and admins, with documentation written for your workflows rather than generic guides." },
    { title: "Go-live and ongoing support", body: "A supported go-live, adoption checks and a clear path to Monthly Support or ad-hoc help as your processes change." },
  ],
}

export const WHY = {
  eyebrow: "Why Fruition",
  heading: "Why teams choose Fruition for monday.com implementation",
  items: [
    { title: "Process before platform", body: "We map and agree the process before we build. It's why our implementations get adopted instead of abandoned after the first month." },
    { title: "monday.com insiders", body: "Fruition was founded by Josh Jebathilak after about six years in sales leadership at monday.com, and is a monday.com Platinum Partner." },
    { title: "Your time zone, not ours", body: "Consultants working in Sydney, Singapore, India, London and New York hours, with pricing for each region." },
    { title: "More than monday.com", body: "We're also an Atlassian partner with a HubSpot practice, and we're OpenAI and Anthropic partners for monday AI and agent work." },
  ],
}

export const REVIEWS = {
  eyebrow: "Client proof",
  heading: "What clients say after a Fruition implementation",
  items: [
    { quote: "We are now utilising monday.com to its full potential, from lead through design and production teams. Everyone knows what stage our projects are in, what's next and what our process is.", name: "Jade Wood", role: "Managing Director, Popology" },
    { quote: "Process automation across campaign management, budget management and project approvals has saved significant amounts of time for staff globally and also improved collaboration across global teams.", name: "Emily Hill", role: "International Markets Manager, Tourism Northern Territory" },
    { quote: "Josh and his team were excellent from start to finish on building our monday.com integrations and automations. Very happy with them.", name: "Luke Reddin", role: "Director, Clean Power Australia" },
    { quote: "Since implementing monday.com, CLSQ has experienced a significant transformation in operational efficiency.", name: "Lorenzo Tejada-Orrell", role: "Chief Innovation Officer, CLSQ" },
  ],
}

export const REGIONS = {
  eyebrow: "monday.com implementation in your region",
  links: [
    { href: "/monday-partner-australia", label: "monday.com partner Australia" },
    { href: "/monday-partner-uk", label: "monday.com partner UK" },
    { href: "/monday-partner-us", label: "monday.com partner US" },
    { href: "/monday-partner-india", label: "monday.com partner India" },
    { href: "/monday-partner-singapore", label: "monday.com partner Singapore" },
    { href: "/training", label: "monday.com training" },
  ],
}

/* ------------------------------------------------------------------ */
/*  FAQ                                                                */
/* ------------------------------------------------------------------ */

export const FAQ_INTRO = {
  eyebrow: "Pricing FAQ",
  heading: "Questions about our pricing and packages",
}

export const FAQS: Array<{ q: string; a: string }> = [
  {
    q: "How much does an implementation cost?",
    a: `An implementation with Fruition costs from ${packageAud(TRAINING.basePriceAud)} one-time for Training & Optimisation (1 team, up to 25 users), from ${packageAud(LOCKSTEP.basePriceAud)} one-time for a Lock-Step build (1-2 teams, up to 50 users), or from ${packageAud(SUPPORT.basePriceAud)} per month for Monthly Support (multiple teams, up to 250 users). On-site doubles the hours on the one-time packages. Prices are set in AUD, shown in your currency, and fixed before work starts. Software licences are paid separately.`,
  },
  {
    q: "How much do Fruition's AI, Atlassian, HubSpot and integration services cost?",
    a: `Each service starts with a fixed-fee initial phase: AI consulting from ${aud(24500)}, production AI agents from ${aud(35000)}, Atlassian from ${aud(10000)}, HubSpot from ${aud(8000)}, and automation and integrations from ${aud(3000)} (all AUD). Mid-scope projects are quoted after a scoping call, with local pricing in the UK and US.`,
  },
  {
    q: "How long does a monday.com implementation take?",
    a: "Training & Optimisation is typically completed in 1-2 weeks. A Lock-Step implementation of one or two workflows typically takes 3-6 weeks from discovery to go-live, followed by 30 days of go-live support. Monthly Support works with you month to month, with change requests handled within 2 business days.",
  },
  {
    q: "What are the steps in a monday.com implementation?",
    a: "A Fruition monday.com implementation follows five steps: 1. discovery and process mapping, 2. configuration of boards, dashboards and permissions, 3. data migration and integrations, 4. role-based training, and 5. go-live and ongoing support. The solution design is signed off before anything is built.",
  },
  {
    q: "Which monday.com implementation package should I choose?",
    a: "Choose Training & Optimisation if you already have your tools in place and need workflows, automations and adoption fixed for one team. Choose Lock-Step if you are rolling out a platform or rebuilding a core workflow for up to 50 users. Choose Monthly Support if several teams need ongoing builds, integrations and change requests.",
  },
  {
    q: `What is included in the ${packageAud(LOCKSTEP.basePriceAud)} Lock-Step package?`,
    a: "Lock-Step includes mapping of 1-2 workflows, a signed-off solution design, up to 8 processes and 2 dashboards, up to 15 automations, 1 integration and 1 data import, 4 build sessions with your team, 3 training sessions, handover and admin documentation, and 30 days of go-live support.",
  },
  {
    q: "How does Monthly Support pricing work?",
    a: `Monthly Support starts at ${packageAud(SUPPORT.basePriceAud)} per month and gives you a named Fruition consultant for ongoing builds, automations, integrations and admin support. Change requests are handled within 2 business days, with a monthly roadmap review. Pricing scales with the number of teams and users supported.`,
  },
  {
    q: "Do implementation prices include software licences?",
    a: "No. Fruition's implementation pricing covers consulting, configuration, integrations and training. Software licences are purchased separately from the provider, and we can advise on the right plan during your free system audit.",
  },
  {
    q: "Are data migration and integrations included?",
    a: "Lock-Step includes 1 integration and 1 data import, for example from spreadsheets or a legacy CRM. Monthly Support includes integrations and migrations on an ongoing basis. Larger migrations, such as moving from Salesforce or HubSpot to monday CRM, are scoped and quoted separately.",
  },
  {
    q: "What if we have more than 250 users or several departments?",
    a: "Rollouts above 250 users, or across several departments and products, are scoped as an enterprise implementation. We combine a Lock-Step build per department with Monthly Support for ongoing change, and quote it after a free system audit.",
  },
  {
    q: "Do monday.com implementation prices differ by region?",
    a: "Yes. Prices on this page are set in AUD and shown in your currency. Fruition has local rates for Australia & NZ, South-East Asia, India & UAE and UK & Europe, delivered by consultants in your time zone.",
  },
  {
    q: "Is Fruition a certified monday.com partner?",
    a: "Yes. Fruition is a monday.com Platinum Partner with consultants in Australia, Singapore, India, the UK and the US, and has worked with more than 900 small and mid-sized organisations.",
  },
]

/* ------------------------------------------------------------------ */
/*  The page's content, as one object                                  */
/* ------------------------------------------------------------------ */

/**
 * Everything editable on the page. The constants above are the defaults;
 * `getImplementationPackagesContent()` (./sanityContent) lays the Sanity
 * singleton `implementationPackagesPage` over them field by field, so a blank
 * field in Sanity shows the default instead of an empty space.
 */
export interface PageContent {
  seo: { title: string; description: string }
  hero: typeof HERO
  overview: typeof OVERVIEW
  packagesIntro: typeof PACKAGES_INTRO
  packages: ImplementationPackage[]
  compareRows: CompareRow[]
  servicesIntro: typeof SERVICES_INTRO
  servicePrices: ServiceGroup[]
  licences: typeof LICENCES
  howPricingWorks: typeof HOW_PRICING_WORKS
  method: typeof METHOD
  why: typeof WHY
  reviews: typeof REVIEWS
  atAGlance: { eyebrow: string; heading: string; rows: Array<{ label: string; value: string }> }
  regions: typeof REGIONS
  faqIntro: typeof FAQ_INTRO
  faqs: Array<{ q: string; a: string }>
  form: Pick<typeof FORM, "heading" | "intro" | "submit" | "footnote" | "thanksHeading" | "thanks">
  cta: typeof CTA
}

export const DEFAULT_CONTENT: PageContent = {
  seo: { title: SEO_TITLE, description: SEO_DESCRIPTION },
  hero: HERO,
  overview: OVERVIEW,
  packagesIntro: PACKAGES_INTRO,
  packages: PACKAGES,
  compareRows: COMPARE_ROWS,
  servicesIntro: SERVICES_INTRO,
  servicePrices: SERVICE_PRICES,
  licences: LICENCES,
  howPricingWorks: HOW_PRICING_WORKS,
  method: METHOD,
  why: WHY,
  reviews: REVIEWS,
  atAGlance: {
    eyebrow: "Fact sheet",
    heading: "Fruition at a glance",
    rows: AT_A_GLANCE.map(([label, value]) => ({ label, value })),
  },
  regions: REGIONS,
  faqIntro: FAQ_INTRO,
  faqs: FAQS,
  form: {
    heading: FORM.heading,
    intro: FORM.intro,
    submit: FORM.submit,
    footnote: FORM.footnote,
    thanksHeading: FORM.thanksHeading,
    thanks: FORM.thanks,
  },
  cta: CTA,
}

/* ------------------------------------------------------------------ */
/*  JSON-LD: one @graph for the whole page                             */
/* ------------------------------------------------------------------ */

/**
 * The page's only JSON-LD block. The Organization node is the site-wide one
 * from the root layout (`/#organization`), referenced by @id rather than
 * redefined; the breadcrumb trail lives here too, and `Breadcrumbs` skips its
 * own BreadcrumbList for this path (see PAGES_WITH_OWN_BREADCRUMB_SCHEMA).
 */
export function buildJsonLd(c: PageContent = DEFAULT_CONTENT) {
  const ORG_ID = `${SITE_URL}/#organization`
  const SERVICE_ID = `${PAGE_URL}#service`
  const COUNTRIES = ["Australia", "New Zealand", "Singapore", "India", "United Arab Emirates", "United Kingdom", "United States", "Canada"]

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: c.seo.title,
        description: c.seo.description,
        inLanguage: "en",
        isPartOf: { "@type": "WebSite", url: SITE_URL, name: "Fruition Services" },
        about: { "@id": SERVICE_ID },
        publisher: { "@id": ORG_ID },
        breadcrumb: { "@id": `${PAGE_URL}#breadcrumb` },
        dateModified: DATE_MODIFIED,
        speakable: { "@type": "SpeakableSpecification", cssSelector: [".answer"] },
      },
      {
        "@type": "Service",
        "@id": SERVICE_ID,
        name: "monday.com implementation packages",
        serviceType: [
          "monday.com implementation",
          "monday.com implementation packages",
          "monday.com implementation services",
          "monday.com implementation consultant",
          "monday.com implementation partner",
          "monday.com setup",
          "monday.com onboarding",
          "monday.com professional services",
        ],
        url: PAGE_URL,
        provider: { "@id": ORG_ID },
        areaServed: COUNTRIES.map((name) => ({ "@type": "Country", name })),
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "monday.com implementation packages",
          itemListElement: c.packages.map((p) => ({
            "@type": "Offer",
            name: p.name,
            description: p.offerDescription,
            url: `${PAGE_URL}#packages`,
            priceSpecification:
              p.cadence === "per month"
                ? {
                    "@type": "UnitPriceSpecification",
                    price: p.basePriceAud,
                    priceCurrency: "AUD",
                    referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" },
                  }
                : { "@type": "PriceSpecification", minPrice: p.basePriceAud, priceCurrency: "AUD" },
            itemOffered: { "@type": "Service", name: p.offerServiceName },
          })),
        },
      },
      {
        "@type": "OfferCatalog",
        "@id": `${PAGE_URL}#services`,
        name: "Fruition services: starting prices",
        url: `${PAGE_URL}#services`,
        itemListElement: c.servicePrices.flatMap((g) =>
          g.items.map((i) => ({
            "@type": "Offer",
            name: `${i.name}: initial phase`,
            url: `${SITE_URL}${i.href}`,
            priceSpecification: { "@type": "PriceSpecification", minPrice: i.fromAud, priceCurrency: "AUD" },
            itemOffered: { "@type": "Service", name: i.name, provider: { "@id": ORG_ID } },
          })),
        ),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "monday.com consulting", item: `${SITE_URL}/monday-partner-australia` },
          { "@type": "ListItem", position: 3, name: "Pricing", item: PAGE_URL },
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${PAGE_URL}#faq`,
        mainEntity: c.faqs.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
      {
        "@type": "Person",
        "@id": `${SITE_URL}/#josh-jebathilak`,
        name: "Josh Jebathilak",
        jobTitle: "Founder & Managing Director",
        worksFor: { "@id": ORG_ID },
      },
    ],
  }
}
