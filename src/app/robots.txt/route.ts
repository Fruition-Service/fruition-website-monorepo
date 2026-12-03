// Serves robots.txt from the app so the team controls its exact contents.
// Cloudflare's managed robots.txt (Security > Settings > "block training in
// robots.txt") must stay OFF for this zone, or Cloudflare will prepend its own
// conflicting Content-Signal block (its managed content is fixed at
// ai-train=no with no ai-input signal and cannot be customized).
//
// Contents follow the file Vadim supplied on 2026-11-25 (monday 2920400177):
// no Content-Signal lines, no Bingbot entry, no Host line. One change from his
// file: the AI crawler group keeps its Allow/Disallow lines (see AI_CRAWLERS).

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.fruitionservices.io'

// Deliberately NOT disallowed:
// - /consulting-blog/{tags,hashtags,search}/ — Wix-era URLs with a stale
//   "noindex" classification in Search Console. They 404 on this site, but
//   Google can only discover that if it is allowed to recrawl them.
// - /consulting-blog/categories/ — noindexed via page metadata; a robots
//   block would stop Google from ever seeing that tag.
// - /faqs?category=... — consolidated onto /faqs via its canonical URL.
// /s/ are short links that redirect to pages Google already has — indexing
// them would only create duplicates of the destinations.
const DISALLOW = ['/internal/', '/studio/', '/s/', '/api/ask-fruit/']

// Answer-engine and model crawlers, named explicitly.
//
// These agents would already be covered by `User-agent: *`. The group exists
// so each one gets an explicit Allow, which agent-readiness scanners look for.
//
// They share ONE group: a crawler that matches a named group ignores the
// wildcard group entirely, so the Disallow lines have to be repeated here or
// /internal/, /studio/ and /s/ would silently open up (Googlebot included).
const AI_CRAWLERS = [
  // OpenAI: training, live browsing, ChatGPT search.
  'GPTBot',
  'ChatGPT-User',
  'OAI-SearchBot',
  // Anthropic: training and live Claude fetches.
  'ClaudeBot',
  'Claude-User',
  // Perplexity: index and live fetches.
  'PerplexityBot',
  'Perplexity-User',
  // Google and Apple keep their AI opt-ins on separate agents.
  'Googlebot',
  'Google-Extended',
  'Applebot',
  'Applebot-Extended',
  // Common Crawl, ByteDance, Amazon, Meta.
  'CCBot',
  'Bytespider',
  'Amazonbot',
  'Meta-ExternalAgent',
]

const POLICY_PREAMBLE = `# As a condition of accessing this website, you agree to abide by the following
# content signals:

# (a)  If a Content-Signal = yes, you may collect content for the corresponding
#      use.
# (b)  If a Content-Signal = no, you may not collect content for the
#      corresponding use.
# (c)  If the website operator does not include a Content-Signal for a
#      corresponding use, the website operator neither grants nor restricts
#      permission via Content-Signal with respect to the corresponding use.

# The content signals and their meanings are:

# search:   building a search index and providing search results (e.g., returning
#           hyperlinks and short excerpts from your website's contents). Search does not
#           include providing AI-generated search summaries.
# ai-input: inputting content into one or more AI models (e.g., retrieval
#           augmented generation, grounding, or other real-time taking of content for
#           generative AI search answers).
# ai-train: training or fine-tuning AI models.
# use:      how AI systems may consume the content (immediate, reference, or full).

# ANY RESTRICTIONS EXPRESSED VIA CONTENT SIGNALS ARE EXPRESS RESERVATIONS OF
# RIGHTS UNDER ARTICLE 4 OF THE EUROPEAN UNION DIRECTIVE 2019/790 ON COPYRIGHT
# AND RELATED RIGHTS IN THE DIGITAL SINGLE MARKET.`

export const dynamic = 'force-static'

export function GET(): Response {
  const body = [
    POLICY_PREAMBLE,
    [
      'User-agent: *',
      'Allow: /',
      ...DISALLOW.map((path) => `Disallow: ${path}`),
    ].join('\n'),
    [
      '# Explicit policy for AI answer engines and model crawlers. Same rules as',
      '# the wildcard group above, restated so each agent sees its own Allow.',
      ...AI_CRAWLERS.map((agent) => `User-agent: ${agent}`),
      'Allow: /',
      ...DISALLOW.map((path) => `Disallow: ${path}`),
    ].join('\n'),
    `Sitemap: ${BASE}/sitemap.xml`,
  ].join('\n\n')

  return new Response(`${body}\n`, {
    headers: { 'Content-Type': 'text/plain' },
  })
}
