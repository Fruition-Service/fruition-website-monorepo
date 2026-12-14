import type { NextConfig } from "next";
import type { Redirect } from "next/dist/lib/load-custom-routes";
import { wixRedirects } from "./src/redirects";
import { tagPostRedirects } from "./src/tagRedirects";
import { retiredUseCaseRedirects } from "./src/features/ai-use-cases/retired";
import { RETIRED_MONDAY_DESTINATION, RETIRED_MONDAY_PATHS } from "./src/lib/retiredLinks";

// Redirects added after the Wix migration (e.g. from SEO/technical audits).
// src/redirects.ts is auto-generated from the migration import — add new
// entries here instead. Placed BEFORE wixRedirects so audits override.
const auditRedirects: Redirect[] = [
  // Bare region roots were never pages and used to 404 (only the ad landing pages under them
  // exist), so each points at the region's monday-partner ad landing page.
  { source: "/us", destination: "/us/monday-partner", permanent: true },
  { source: "/uk", destination: "/uk/monday-partner", permanent: true },
  { source: "/au", destination: "/au/monday-partner", permanent: true },
  // ── Consolidations (July 2026 traffic audit) ──
  // Case-study hub folded into the ranked client-stories library.
  { source: "/case-studies", destination: "/customer-testimonials#case-studies", permanent: true },
  // Legacy Wix/editor path still stored in Sanity (makePartnersPage) that 404s.
  { source: "/about/case-studies", destination: "/customer-testimonials#case-studies", permanent: true },
  // Duplicate Aircall / Make pages → their canonical partner pages.
  { source: "/integrations/aircall", destination: "/partnerships/aircall-partner", permanent: true },
  { source: "/monday-consulting-solutions/aircall", destination: "/partnerships/aircall-partner", permanent: true },
  { source: "/integrations/make", destination: "/partnerships/make-partners", permanent: true },
  // Wix "copy-of" duplicates still visited (PostHog, Nov 2026): the Make one answered 200 with an
  // empty partnerships shell, the About one 404'd.
  { source: "/partnerships/copy-of-certified-make-partner", destination: "/partnerships/make-partners", permanent: true },
  { source: "/copy-of-about", destination: "/about-us", permanent: true },
  // Accidental duplicate blog post.
  { source: "/post/monday-com-vs-clickup-1", destination: "/post/monday-com-vs-clickup", permanent: true },
  // n8n service page folded into the certified-partner page (Aircall pattern).
  { source: "/ai-consulting/n8n", destination: "/partnerships/n8n-integration-partner", permanent: true },
  // Renamed to the dedicated Training page (28 Oct 2026 website call, monday 2893019668).
  { source: "/monday-training", destination: "/training", permanent: true },
  // monday-products cluster (July 2026 build, zero traffic) pruned into
  // the ranked monday.com service pages.
  { source: "/monday-products", destination: "/implementation-packages", permanent: true },
  { source: "/monday-products/crm", destination: "/monday-crm-consulting", permanent: true },
  { source: "/monday-products/service", destination: "/monday-consulting-solutions/monday-service", permanent: true },
  { source: "/monday-products/work-management", destination: "/implementation-packages", permanent: true },
  { source: "/monday-products/dev", destination: "/implementation-packages", permanent: true },
  { source: "/monday-products/ai", destination: "/implementation-packages", permanent: true },
  { source: "/monday-products/enterprise", destination: "/implementation-packages", permanent: true },
  // Atlassian leaves folded into the hub's in-page deep dives (November 2026
  // traffic review, monday 2899845035). statusCode 301, not permanent (308).
  { source: "/atlassian-consulting/jira", destination: "/atlassian-consulting#jira", statusCode: 301 },
  { source: "/atlassian-consulting/confluence", destination: "/atlassian-consulting#confluence", statusCode: 301 },
  { source: "/atlassian-consulting/jira-service-management", destination: "/atlassian-consulting#jsm", statusCode: 301 },
  { source: "/atlassian-consulting/jira-to-monday-migration", destination: "/atlassian-consulting#migration", statusCode: 301 },
  // HubSpot leaves folded into the hub's in-page sections (monday 2900266080).
  // The destination carries the section anchor, as /case-studies does.
  { source: "/hubspot-consulting/implementation", destination: "/hubspot-consulting#implementation", statusCode: 301 },
  { source: "/hubspot-consulting/breeze-ai", destination: "/hubspot-consulting#breeze-ai", statusCode: 301 },
  { source: "/hubspot-consulting/monday-hubspot-integration", destination: "/hubspot-consulting#integration", statusCode: 301 },
  { source: "/hubspot-consulting/hubspot-to-monday-migration", destination: "/hubspot-consulting#migration", statusCode: 301 },
  // The old HubSpot partner page is retired into the hub too (RETIRED_PARTNERSHIP_SLUGS).
  { source: "/partnerships/certified-hubspot-partner", destination: "/hubspot-consulting", statusCode: 301 },
  // The old Atlassian partner page is retired into the hub too: its copy is the #partner section
  // (RETIRED_PARTNERSHIP_SLUGS, Edward 13 Nov 2026).
  { source: "/partnerships/certified-atlassian-partner", destination: "/atlassian-consulting#partner", statusCode: 301 },
  // monday item 2918501227 (Dec 2026): the monday.com implementation consultants page and the monday.com
  // partner page are consolidated into /monday-partner-australia, whose sections now carry their content
  // (scripts/vc/monday-consolidation-2026-12.ts). Retired in src/lib/retiredLinks.ts.
  { source: "/monday-implementation-consultants", destination: "/monday-partner-australia", statusCode: 301 },
  { source: "/partnerships/monday-consulting-partner", destination: "/monday-partner-australia", statusCode: 301 },
  // The 12 /ai-use-cases/<industry> pages are retired: each industry's use cases
  // now sit in the #ai-use-cases section of its landing page; cross-industry
  // goes to the hub (13 Nov 2026, Edward). Mapping in src/features/ai-use-cases.
  ...retiredUseCaseRedirects,

  // ── Orphaned Wix pages (September 2026, fruitionmonday.com cutover) ──
  // Found by replaying the retired Wix site's sitemap against this one: of its
  // 52 page paths these seven were the only ones with no live successor. All
  // 241 /post/<slug> URLs already resolved and were checked for a real <h1>,
  // not just a 200. Destinations come from each old page's own <title>.
  { source: "/monday-com-training", destination: "/training", permanent: true },
  { source: "/monday-crm-demo", destination: "/monday-crm-consulting", permanent: true },
  // Titled "Certified Monday.com Platinum Partner in the UK" — a Google Ads
  // landing page, so it may still be taking paid traffic.
  { source: "/google-ads-uk-landing", destination: "/monday-partner-uk", permanent: true },
  { source: "/license-procurement-page", destination: "/licence-procurement", permanent: true },
  // 28 Oct 2026 (Edward): /pricing is now the implementation packages page, which
  // prices everything Fruition sells. The licence page it used to hold moved to
  // /licence-procurement.
  { source: "/pricing", destination: "/implementation-packages", permanent: true },
  { source: "/pricing.md", destination: "/licence-procurement.md", permanent: true },
  // Wix editor scaffolding with no real content — park on the homepage.
  { source: "/button-redirect-page", destination: "/", permanent: true },
  { source: "/new-menu", destination: "/", permanent: true },
  // Titled "monday.com Consultants" on the old site. It has no route file here,
  // so /partnerships/[slug] was serving it as a 200 with an empty shell — a
  // soft 404 that a status-code sweep cannot see (see /page-authoring).
  { source: "/partnerships/consultants", destination: "/monday-partner-australia", permanent: true },
  // The Wix site published per-type sitemaps. scripts/import-blog.ts and
  // scripts/MIGRATION-REPORT.md reference these two; both now 404, so send
  // crawlers and old Search Console entries to the single sitemap.
  { source: "/blog-posts-sitemap.xml", destination: "/sitemap.xml", permanent: true },
  { source: "/blog-categories-sitemap.xml", destination: "/sitemap.xml", permanent: true },

  // ── Blog consolidation (August 2026 content audit, board item 2816307976) ──
  // Sixteen thin/overlapping consultant posts folded into the canonical piece
  // for each cluster. Source and destination are taken verbatim from the
  // "Edward:" instructions in the audit sheet.
  //
  // NOTE: every source below still serves its own content. These are only safe
  // once Ishani's "get useful content and merge" step is done for that row —
  // otherwise the merge loses the material it was supposed to pull across.
  { source: "/post/mondaycom-implementation-consultants", destination: "/post/mondaycom-implementation-roi", permanent: true },
  { source: "/post/mondaycom-implementation-consultant-diy-self-service", destination: "/post/mondaycom-consulting-packages-vs-diy", permanent: true },
  { source: "/post/monday-crm-implementation-consultant", destination: "/post/monday-crm-for-sales-teams-implementing-strategies", permanent: true },
  { source: "/post/monday-crm-sales-teams-implementing-strategies", destination: "/post/monday-crm-for-sales-teams-implementing-strategies", permanent: true },
  { source: "/post/monday-crm-consultants", destination: "/post/monday-crm-for-sales-teams-implementing-strategies", permanent: true },
  { source: "/post/monday-crm-implementation", destination: "/monday-partner-australia", permanent: true },
  { source: "/post/monday-crm-consultant", destination: "/post/finding-monday-com-certified-partner", permanent: true },
  { source: "/post/monday-consultants", destination: "/post/finding-monday-com-certified-partner", permanent: true },
  { source: "/post/monday-com-partner-fruition-services", destination: "/post/finding-monday-com-certified-partner", permanent: true },
  { source: "/post/monday-com-implementation-certified-experts", destination: "/post/finding-monday-com-certified-partner", permanent: true },
  { source: "/post/how-can-you-find-a-reliable-monday-com-certified-partner-for-your-business", destination: "/post/finding-monday-com-certified-partner", permanent: true },
  { source: "/post/hire-mondaycom-partner-questions", destination: "/post/finding-monday-com-certified-partner", permanent: true },
  { source: "/post/monday-com-implementation", destination: "/post/mondaycom-consulting-packages-vs-diy", permanent: true },
  { source: "/post/hire-monday-com-experts", destination: "/post/mondaycom-consulting-packages-vs-diy", permanent: true },
  { source: "/post/monday-com-consultants-help", destination: "/monday-crm-consulting", permanent: true },
  { source: "/post/monday-com-consultant-implementation-framework", destination: "/monday-crm-consulting", permanent: true },

  // ── Legacy Wix URLs still receiving traffic (GA4, July 2026) ──
  { source: "/leadership", destination: "/fruition-team", permanent: true },
  { source: "/members", destination: "/fruition-team", permanent: true },
  { source: "/people", destination: "/fruition-team", permanent: true },
  { source: "/speakers", destination: "/fruition-team", permanent: true },
  { source: "/board", destination: "/fruition-team", permanent: true },
  { source: "/advisory-board", destination: "/fruition-team", permanent: true },
  { source: "/alumni", destination: "/fruition-team", permanent: true },
  { source: "/cohort", destination: "/fruition-team", permanent: true },
  { source: "/committee", destination: "/fruition-team", permanent: true },
  { source: "/faculty", destination: "/fruition-team", permanent: true },
  { source: "/graduates", destination: "/fruition-team", permanent: true },
  { source: "/blogs", destination: "/consulting-blog", permanent: true },
  { source: "/directory", destination: "/certifications-and-awards", permanent: true },
  { source: "/contact", destination: "/contact-us", permanent: true },
  { source: "/contacts", destination: "/contact-us", permanent: true },
  { source: "/enquiry", destination: "/contact-us", permanent: true },
  { source: "/enquiries", destination: "/contact-us", permanent: true },
  { source: "/agenda", destination: "/", permanent: true },
  { source: "/thank-you-page-1", destination: "/", permanent: true },
  // Broken trailing-dot variant seen in analytics.
  { source: "/monday-implementation-consultants.", destination: "/monday-partner-australia", permanent: true },
  {
    source: "/_files/ugd/a280a5_11fba06999d94082af98412eb473461c.pdf",
    destination: "/legal/deprecated/uk",
    permanent: true,
  },

  // WFO Legal agreements → Google Docs
  {
    source: "/legal/wfo-agreement-au",
    destination: "https://docs.google.com/document/d/1LPRN-5sS-dRKTsOgD-sAn6vH3_PpprTdchu_kqj-hgQ/edit?tab=t.0",
    permanent: true,
  },
  {
    source: "/legal/wfo-agreement-uk",
    destination: "https://docs.google.com/document/d/1C8SdBihVPCeWI4Fshs15mlpmNbAVcEz8YLPkdcEjrEE/edit?tab=t.0",
    permanent: true,
  },
  {
    source: "/legal/wfo-agreement-us",
    destination: "https://docs.google.com/document/d/1Pq-BsYgWVZhSGP3ZaTLiUQMdA7BbY6eE1K4wFwUJi5M/edit?tab=t.0",
    permanent: true,
  },
  // Managed Service agreements → Google Docs
  {
    source: "/legal/managed-service-agreement-au",
    destination: "https://docs.google.com/document/d/1knbbSPyIGg1CxfbPBjrwPuD6E6O38qgG7M7g5chu-JE/edit?tab=t.0",
    permanent: true,
  },
  {
    source: "/legal/managed-service-agreement-uk",
    destination: "https://docs.google.com/document/d/1g2pckxr4Ig1o_TZdkLfNy1Z_H-QUhSA5ulK10eWTLTk/edit?tab=t.0",
    permanent: true,
  },
  {
    source: "/legal/managed-service-agreement-us",
    destination: "https://docs.google.com/document/d/1WsFnSKy1XK4W75tDVQLBAxw_YbJrLG_IVGw7rgOgiiw/edit?tab=t.0",
    permanent: true,
  },
  //

  {
    source: "/solutions/monday-com-manufacturing",
    destination: "/monday-for-manufacturing",
    permanent: true,
  },

  // ── Vadim's missing-redirect list (monday.com item 2816307976, update
  // 132034937, posted 2026-09-01 by vadim@fruitionservices.io) ──
  // Twenty-one old blog URLs folded into their canonical successors. Unlike
  // the entries above these use an explicit `statusCode: 301` rather than
  // `permanent: true`: `permanent` emits a 308, and the SEO reviews on that
  // same item repeatedly failed this work for not returning a literal 301.
  // Google treats the two identically, but the acceptance test here is the
  // status code on the wire, so emit the code that was asked for.
  //
  // Nine of these sources ("Delete <url> and redirect to ...") also had their
  // Sanity blogPost document unpublished; a full JSON backup of every removed
  // document is committed at scripts/data/blog-archive/vadim-21-removed-posts.json.
  // Item 16 was a slug change, not a deletion: the post itself was renamed in
  // Sanity from monday-work-management-workcanvas-2026-roadmap to
  // monday-work-management-updates and the old URL redirects to the new one.

  // 1: partner-selection post → the canonical certified-partner guide.
  { source: "/post/monday-com-partner-how-to-pick-the-right-partner-for-you-2024", destination: "/post/finding-monday-com-certified-partner", statusCode: 301 },
  // 2-4: three implementation-pitfalls variants → the canonical piece.
  // 3 previously 308'd to 4's slug; pointing both straight at the destination
  // removes that hop (4 is itself this post's own retired slug).
  { source: "/post/monday-com-experts", destination: "/post/mondaycom-implementation-challenges", statusCode: 301 },
  { source: "/post/how-to-avoid-common-pitfalls-during-monday-com-implementation", destination: "/post/mondaycom-implementation-challenges", statusCode: 301 },
  { source: "/post/pitfalls-monday-com-implementation", destination: "/post/mondaycom-implementation-challenges", statusCode: 301 },
  // 5: monday Service explainer → the monday Service solution page.
  { source: "/post/monday-service-everything-you-need-to-know-2024", destination: "/monday-consulting-solutions/monday-service", statusCode: 301 },
  // 6: deleted; → the monday consulting partner page.
  { source: "/post/monday-partner", destination: "/monday-partner-australia", statusCode: 301 },
  // 7: marketing post → the monday-for-marketing solution page.
  { source: "/post/monday-com-for-marketing", destination: "/monday-for-marketing", statusCode: 301 },
  // 8-12: the construction cluster → the monday-for-construction page.
  // 10 and 11 are deleted, 8/9/12 are redirects only.
  { source: "/post/mondaycom-for-construction-site-to-office-gap", destination: "/monday-for-construction", statusCode: 301 },
  { source: "/post/mondaycom-for-construction-australia", destination: "/monday-for-construction", statusCode: 301 },
  // 10: Vadim wrote "Delete ... and redirect" with no destination given. Its
  // near-duplicate slug at 11 (monday-crm-construction) and the rest of this
  // cluster all route to /monday-for-construction, so it follows them rather
  // than being left to 404 on deletion. Flagged for Vadim to confirm.
  { source: "/post/monday-crm-for-construction", destination: "/monday-for-construction", statusCode: 301 },
  { source: "/post/monday-crm-construction", destination: "/monday-for-construction", statusCode: 301 },
  { source: "/post/benefits-of-monday-com-for-construction", destination: "/monday-for-construction", statusCode: 301 },
  // 13-15: construction daily-reports cluster → the templates guide.
  { source: "/post/daily-reports-templates-for-construction-businesses", destination: "/post/mondaycom-construction-daily-report-templates", statusCode: 301 },
  { source: "/post/monday-com-for-construction-why-do-construction-businesses-need-daily-reports", destination: "/post/mondaycom-construction-daily-report-templates", statusCode: 301 },
  { source: "/post/monday-com-for-construction", destination: "/post/mondaycom-construction-daily-report-templates", statusCode: 301 },
  // 16: blog URL changed in Sanity; old slug → the renamed post.
  { source: "/post/monday-work-management-workcanvas-2026-roadmap", destination: "/post/monday-work-management-updates", statusCode: 301 },
  // 17-19: deleted vertical CRM posts → their solution pages.
  { source: "/post/monday-crm-for-real-estate", destination: "/monday-for-real-estate", statusCode: 301 },
  { source: "/post/monday-crm-for-professional-services", destination: "/monday-for-professional-services", statusCode: 301 },
  { source: "/post/monday-crm-for-manufacturing", destination: "/monday-for-manufacturing", statusCode: 301 },
  // 20-21: deleted automations posts → the canonical automations guide.
  { source: "/post/monday-com-automations", destination: "/post/how-to-monday-com-automations", statusCode: 301 },
  { source: "/post/monday-automation-secrets", destination: "/post/how-to-monday-com-automations", statusCode: 301 },

  // ── Follow-up removals on the same SEO thread ──
  // Same treatment as the block above: the Sanity blogPost is unpublished
  // (recoverable from scripts/data/blog-archive/) and its URL 301s to the page
  // that now carries the topic.

  // The Platinum-partner announcement post; the partnership page covers it.
  { source: "/post/mondaycom-platinum-partner-fruition", destination: "/monday-partner-australia", statusCode: 301 },

  // monday 2894768426: the Quick Implementation Packages post was consolidated
  // into the implementation/pricing page, so its URL forwards there.
  { source: "/post/mondaycom-quick-implementation-packages", destination: "/implementation-packages", statusCode: 301 },

  // ── Legacy Wix blog tag/hashtag archives (September 2026) ──
  // The old Wix blog had per-tag and per-hashtag archive pages. This site has
  // no tag concept at all (blogPost has categories, not tags), so every one of
  // those URLs has to land somewhere. src/redirects.ts already parks 690 of
  // them on /consulting-blog, but that list was enumerated from the Wix export,
  // so any tag the export missed still 404s — /tags/monday-ai-pricing-model and
  // /tags/ai-pricing are two that were reported live. These rules replace the
  // enumeration with a pattern, so a slug missing from the export can no longer
  // 404. This is only the fallback — a tag that names a real article is sent
  // to that article by tagPostRedirects, which runs first.
  // `:slug*` matches zero or more segments, which also covers the bare
  // /consulting-blog/tags and /consulting-blog/hashtags index URLs.
  //
  // These sit in auditRedirects (before wixRedirects) deliberately: they now
  // handle every tag URL, and the enumerated entries downstream are unreachable
  // but harmless — src/redirects.ts is generated, so they stay put.
  { source: "/consulting-blog/tags/:slug*", destination: "/consulting-blog", permanent: true },
  { source: "/consulting-blog/hashtags/:slug*", destination: "/consulting-blog", permanent: true },
  // Retired duplicate solution pages (October 2026 SEO review, Vadim)
  // The hub and its six suffix-numbered duplicates came from the early Wix import: thin
  // copies that competed with the real service pages. The hub redirects to
  // /monday-partner-australia (it went to the implementation consultants page until that was
  // consolidated in Dec 2026); each duplicate redirects to its clean sibling.
  { source: "/monday-consulting-solutions", destination: "/monday-partner-australia", permanent: true },
  { source: "/monday-consulting-solutions/monday-service-1", destination: "/monday-partner-australia", permanent: true },
  { source: "/monday-consulting-solutions/monday-product-management-5", destination: "/monday-partner-australia", permanent: true },
  { source: "/monday-consulting-solutions/monday-for-hr-2", destination: "/monday-consulting-solutions/monday-for-hr", permanent: true },
  { source: "/monday-consulting-solutions/monday-project-management-0", destination: "/monday-consulting-solutions/monday-project-management", permanent: true },
  { source: "/monday-consulting-solutions/monday-for-finance-4", destination: "/industries/financial-services", permanent: true },
  { source: "/monday-consulting-solutions/solar-crm-solution-6", destination: "/industries/solar-renewables", permanent: true },


  // November 2026 site cleanup: thin or duplicate pages removed, each sent to
  // the closest live page. Sanity documents are kept (ids in the PR body).
  { source: "/monday-consulting-solutions/monday-for-cabinetry-renovation", destination: "/monday-partner-australia", permanent: true },
  { source: "/partnerships/certified-guidde-partner", destination: "/training", permanent: true },
  { source: "/partnerships/langgraph-partner", destination: "/ai-consulting/agent-development", permanent: true },
  { source: "/monday-consulting-solutions/monday-for-finance", destination: "/industries/financial-services", permanent: true },
  { source: "/monday-consulting-solutions/solar-crm-solution", destination: "/industries/solar-renewables", permanent: true },
  { source: "/monday-consulting-solutions/monday-product-management", destination: "/monday-partner-australia", permanent: true },
  // Duplicate author pages.
  { source: "/author/ishani-chowdhury", destination: "/author/ishani-dhar-chowdhury", permanent: true },
  { source: "/author/ishani-dhar-chowdury", destination: "/author/ishani-dhar-chowdhury", permanent: true },
  { source: "/author/fruition-services", destination: "/author/fruition-editorial", permanent: true },

  // monday 2909158661 (Vadim): the partner-directory post is folded into the
  // canonical certified-partner guide. Its Sanity blogPost is still published
  // and is left untouched; this redirect runs before the page, so it wins.
  // Explicit `statusCode: 301` (not `permanent`, which emits a 308) because the
  // acceptance check on redirect items is the literal status code on the wire.
  { source: "/post/monday-com-partner-directory", destination: "/post/finding-monday-com-certified-partner", statusCode: 301 },

  // monday 2893694816: /contactustest was a staff sandbox of past booking-card
  // versions and is deleted. `:path*` matches zero or more segments, so the
  // bare URL and anything under it land on the real contact page.
  { source: "/contactustest/:path*", destination: "/contact-us", permanent: true },

  // monday 2904193295: a malformed link (relative href glued to an absolute
  // URL) reached /monday-partner-ukhttps:/www.fruitionservices.io/... and
  // chained to a 404. The colon is escaped so path-to-regexp reads it as a
  // literal; the second entry covers the percent-encoded colon.
  { source: "/monday-partner-ukhttps\\::rest(.*)", destination: "/monday-partner-uk", permanent: true },
  { source: "/monday-partner-ukhttps%3A:rest(.*)", destination: "/monday-partner-uk", permanent: true },

  // monday 2912577113 (Vadim, 18 Nov 2026): eight old posts folded into
  // stronger pages, as literal 301s. Each source's Sanity blogPost is
  // unpublished; a JSON backup is at
  // scripts/data/blog-archive/vadim-2026-11-18-removed-posts.json.
  { source: "/post/how-to-find-the-right-monday-crm-consultant", destination: "/post/finding-monday-com-certified-partner", statusCode: 301 },
  { source: "/post/diy-vs-expert-when-you-need-to-hire-consultants", destination: "/post/mondaycom-consulting-packages-vs-diy", statusCode: 301 },
  { source: "/post/diy-monday-crm-setups-fail", destination: "/post/mondaycom-consulting-packages-vs-diy", statusCode: 301 },
  { source: "/post/mondaycom-implementation-process-fruition-steps", destination: "/monday-partner-australia", statusCode: 301 },
  { source: "/post/fruition-monday-silver-partner", destination: "/certifications-and-awards", statusCode: 301 },
  { source: "/post/fruition-monday-gold-partnership", destination: "/certifications-and-awards", statusCode: 301 },
  { source: "/post/monday-partners-us-fruition", destination: "/monday-partner-us", statusCode: 301 },
  { source: "/post/fruition-goes-global-uk", destination: "/monday-partner-uk", statusCode: 301 },
  // monday 2930537212 (Vadim, 4 Dec 2026): the two Enterprise vs Pro posts are
  // folded into the main Enterprise pricing post. Both Sanity blogPosts are
  // unpublished; a JSON backup is at
  // scripts/data/blog-archive/vadim-2026-12-04-removed-posts.json.
  { source: "/post/mondaycom-enterprise-pricing-plan-vs-pro", destination: "/post/monday-com-enterprise-pricing", statusCode: 301 },
  { source: "/post/monday-com-pro-vs-enterprise", destination: "/post/monday-com-enterprise-pricing", statusCode: 301 },
  // A Wix slug (src/redirects.ts) that pointed at the silver-partner post,
  // sent straight to the final page so it is one hop, not two.
  { source: "/post/fruition-services-becomes-an-official-monday-silver-partner", destination: "/certifications-and-awards", statusCode: 301 },
];

const nextConfig: NextConfig = {
  // Barrel-file tree-shaking for heavy libraries — keeps only the icons/charts
  // actually used out of the server bundle (Cloudflare Worker 10 MiB limit).
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "react-icons",
      "recharts",
      "@sanity/ui",
      "@sanity/icons",
      "date-fns",
    ],
  },
  async redirects() {
    // The 690 /consulting-blog/tags/* and 12 /consulting-blog/hashtags/*
    // entries in the generated wixRedirects are now unreachable: every tag URL
    // is handled either by tagPostRedirects or by the catch-all in
    // auditRedirects, both of which run first. Dropping them here keeps the
    // total route count down — Next warns past 1000, and carrying both the
    // enumeration and the replacement pushed it to 1221. src/redirects.ts is
    // generated, so the filter lives here rather than in that file.
    const supersededTagRedirect = (r: Redirect) =>
      r.source.startsWith("/consulting-blog/tags/") ||
      r.source.startsWith("/consulting-blog/hashtags/");

    // Generated Wix entries that pointed at a page retired since (RETIRED_MONDAY_PATHS) go straight to
    // its replacement, one hop instead of two.
    const retiredMonday = (r: Redirect): Redirect =>
      RETIRED_MONDAY_PATHS.has(r.destination) ? { ...r, destination: RETIRED_MONDAY_DESTINATION } : r;

    const laterRedirects = [
      ...auditRedirects,
      ...wixRedirects.filter((r) => !supersededTagRedirect(r)).map(retiredMonday),
    ];

    // Some posts a tag names were themselves consolidated into another page by
    // the blog-audit rules above, which would make the tag a two-hop chain
    // (tag → old post → canonical post). Follow the chain here so each tag
    // redirects straight to where it actually ends up. Exact sources only —
    // pattern sources (":" / "*") are not a lookup key — and capped at a few
    // hops so a redirect cycle can't hang the build.
    const exactDestinations = new Map(
      laterRedirects
        .filter((r) => !r.source.includes(":") && !r.source.includes("*"))
        .map((r) => [r.source, r.destination] as const)
    );
    const resolveFinal = (destination: string) => {
      let current = destination;
      for (let hop = 0; hop < 5; hop++) {
        const next = exactDestinations.get(current);
        if (!next || next === current) break;
        current = next;
      }
      return current;
    };

    // Order matters: tagPostRedirects sends a legacy tag URL to the article
    // that tag names, so it must win over the /consulting-blog/tags/:slug*
    // catch-all in auditRedirects, which is the fallback for tags that name
    // no article.
    // The AI use case hub replaces the old Solutions Catalogue (Josh, 27 Oct
    // 2026). The catalog route was deleted in monday 2893694816; `:path*`
    // sends the bare URL and anything under it to the hub.
    const hubRedirects: Redirect[] = [
      {
        source: "/monday-consulting-solutions/catalog/:path*",
        destination: "/ai-use-cases",
        permanent: true,
      },
    ];

    return [
      ...hubRedirects,
      ...tagPostRedirects.map((r) => ({ ...r, destination: resolveFinal(r.destination) })),
      ...laterRedirects,
    ];
  },
  // RFC 8288 Link headers. Agents that fetch a page can see the sitemap and the
  // markdown twin of that page without parsing the HTML first. Only advertise
  // an alternate that really serves markdown: the targets are the static files
  // in public/ (llms.txt, index.md, licence-procurement.md, about-us.md), which the Workers
  // asset handler serves as text/markdown and text/plain.
  async headers() {
    const markdownAlternate = (path: string) =>
      `<${path}>; rel="alternate"; type="text/markdown"`;
    return [
      {
        source: "/",
        headers: [
          {
            key: "Link",
            value: [
              '</sitemap.xml>; rel="sitemap"',
              '</llms.txt>; rel="alternate"; type="text/plain"',
              '</.well-known/ard.json>; rel="service-desc"; type="application/json"',
              markdownAlternate("/index.md"),
            ].join(", "),
          },
        ],
      },
      // The embedded Sanity Studio is staff-only: keep it out of search.
      {
        source: "/studio/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/licence-procurement",
        headers: [{ key: "Link", value: markdownAlternate("/licence-procurement.md") }],
      },
      {
        source: "/about-us",
        headers: [{ key: "Link", value: markdownAlternate("/about-us.md") }],
      },
    ];
  },
  async rewrites() {
    return [
      // Old Wix WFO PDF URLs → deprecation pages
      {
        source: "/_files/ugd/39b8ef_a6e9b1be0e754503b1a0df07e3d81e6d.pdf",
        destination: "/legal/deprecated/au",
      },
      {
        source: "/_files/ugd/39b8ef_1dc32166aa204f2f997e63c60548c9dd.pdf",
        destination: "/legal/deprecated/us",
      },
      {
        source: "/_files/ugd/a280a5_11fba06999d94082af98412eb473461c.pdf",
        destination: "/legal/deprecated/uk",
      },
      // Old NAM MSA PDF path → US deprecation page
      {
        source: "/fruition-master-services-agreement.pdf",
        destination: "/legal/deprecated/us",
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/images/**",
      },
      {
        protocol: "https",
        hostname: "static.wixstatic.com",
      },
    ],
  },
};

export default nextConfig;

// Cloudflare (OpenNext) local-dev integration: lets `next dev` access
// Cloudflare bindings and keeps the dev server aligned with the Workers runtime.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
