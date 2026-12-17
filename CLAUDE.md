# Fruition website

Deployed as a single Cloudflare Worker (`fruition-landing`) via OpenNext. Content comes from Sanity. Full map: [docs/architecture.md](docs/architecture.md). Hosting, deploy, rollback, env vars: [docs/cloud.md](docs/cloud.md).

This repository is public. Do not commit secret values, `.env*` (except `.env.example`) or `.dev.vars`. Name env vars; do not paste them.

Verify with `npm test && npm run typecheck && npm run lint` before saying a change is done. `npm run build` takes about 2 minutes and is only needed for build-shape changes (next.config, deps, route structure). Use `npm run preview`, not `next dev`, to debug anything that depends on the Workers runtime.

## Review before publish (since 2026-12-17)
No change reaches fruitionservices.io without a preview reviewed by Josh or Edward first. Josh asked for this in #fruition-digital on 17 Dec 2026: formatting slips get through when agents push straight to live. The automated gates (CI, branch protection on `production`) check code shape, not how a page looks.
1. Branch, push, open the PR into `production`. CI runs and `deploy.yml` uploads a preview version.
2. Take the preview URL from the PR's **Preview deployment** link (the Deploy workflow job summary; no PR comment is posted, see #582). For a visual change, also take desktop (1440) and mobile (375) screenshots of the changed page on that preview.
3. Reply in the Slack thread the request came from (or #fruition-digital when it came another way): the preview link, or the screenshots when the change is visual, plus one line saying what changed.
4. Wait. Josh or Edward replies approving in that thread. Green CI is not approval, and neither is your own judgement that it looks fine. No reply, no merge. Remind once after a day.
5. Ask Josh or Edward to approve the PR on GitHub, or to squash-merge it themselves. A reply in the Slack thread is the go-ahead, but the branch ruleset only unlocks on a review on the PR, and agents have no bypass. Once it is merged, wait for the Deploy workflow to finish, then reply in the same thread confirming it is live, with the live URL.
- A revert of a change that is breaking production may ship without waiting; say so in the thread when you do it.
- Sanity publishes and portal content edits bypass PRs and go live in about two minutes. Treat them the same way: hold the publish until the preview has been approved. Build the preview as a draft or on a preview deployment where the schema allows it, otherwise screenshot the draft in Studio.
- Open a PR only for a change someone asked for. Nothing else is merged into `production`.
- The Fruition delivery bot (`fd.py`) already does this for monday cards: before/after screenshots go to Edward on Telegram and it merges only after he taps Approve. Slack-originated work gets the same treatment by hand in the thread.

## SEO hold: headings (since 2026-11-11)
Do not change any H1-H6 heading or subheading text, level or wording on fruitionservices.io pages based on Annica Galang's two suggestion PDFs ('[For SEO Review] Services pages - Copy suggestions' and '[For SEO and Design Review] Site-wide edit suggestions') until Vadim (Fruition SEO) has reviewed them and confirmed in Slack. Frequent layout and heading changes hurt SEO.
- Other copy and design changes from the monday item 'Website design edit suggestions' may proceed.
- This also applies to Sanity content edits that change headings from those docs.
- Remove this section once Vadim confirms in Slack.

## Gotchas
- `production` is the mainline branch. There is no `main`. Branch from it, PR into it, squash-merge. Merging deploys to the live site automatically. Feature branches drift behind fast: rebase before you assume a conflict is real.
- `npm run build` fetches live Sanity data. `getaddrinfo ENOTFOUND *.apicdn.sanity.io` is a network failure, not your code. Retry before debugging.
- Do not call `headers()` or `cookies()` in `src/app/layout.tsx`. A dynamic API in the root layout makes every route dynamic; it held the site at `no-store` with 1.4 to 2.3s TTFB until 2026-08-21. Check the build's static/dynamic counts after layout changes; fetch request-specific data client-side.
- The Worker is near Cloudflare's 10 MiB limit. Every new dependency and route handler counts: prefer dynamic imports for heavy client libraries and check the size in the deploy output.
- Keep `src/middleware.ts`; do not migrate to `proxy.ts`. It compiles to the Node runtime, which the OpenNext Cloudflare adapter rejects.
- Publishing in Sanity revalidates every page and bumps the edge content version, so Studio edits go live in about two minutes without a deploy. Verify on the plain URL and read `x-edge-cache`, not with a `?cb=` buster.
- Do not hand-edit `src/redirects.ts` (892 generated Wix redirects) or `src/tagRedirects.ts`. New redirects go in `auditRedirects` in `next.config.ts`.
- New pages must be added to `STATIC_PATHS` in `src/app/sitemap.ts` by hand.
- An unknown `/partnerships/<slug>` returns 200 with an empty shell, not a 404, so link checkers miss nav links to missing pages. Check page files exist by hand.
- Portal auth is per page, not middleware: every `/internal` page calls `requirePortalUser()` and every `/api/internal` route `getPortalApiUser()`.
- FAQs have two Sanity sources (`faqTabs` on the page vs central `faqItem`). Use `resolveFaqTabs()`; FAQ JSON-LD comes only from `FaqAccordion`.
- Ad landing pages (`src/app/{au,uk,us,sea}`) bypass the root layout, so layout-level changes (tags, banners, nav) do not reach them. Each needs a `route.ts` calling `landingPageResponse` with a unique `adwords-lp-*` source and its region.
- Every page ships a complete `<head>`, enforced in CI (`pageMetadata.test.ts`, `adLandingPageHead.test.ts`). Do not hand-roll those tags or weaken those tests to get a page through.
- Forms, PR previews and local dev all hit the real monday boards, Calendly, Resend and Slack. Do not submit junk. If a test must write to monday, clear any `people` column and delete the item at once.
- Marketa (`marketa-monorepo`) writes into this site's Sanity dataset and shares the portal Supabase `portal_drafts` table. Do not rename `blogPost` fields, change the `blog-portal-<slug>` doc id rule, move `/post/<slug>`, or drop unknown keys from `portal_drafts.metadata`. Contracts: [docs/architecture.md §9](docs/architecture.md#9-marketa-contracts). No Marketa code lives here; do not reintroduce it.

## Design rules
UI work follows [DESIGN.md](DESIGN.md) and [PRODUCT.md](PRODUCT.md); a hook enforces them on edits under `src/`.
- Semantic tokens from `src/app/globals.css` only: no raw hex, no inline `style` for layout or type.
- Exactly three breakpoints: base, `md:` (768px), `lg:` (1024px).
- Poppins and JetBrains Mono only.
- Do not rewrite page copy or Sanity content during visual work.
- Supplied HTML (build packs, mockups, agency drops) is a reference, not code to ship. Keep its copy verbatim and its section structure; discard its CSS, fonts, colours and breakpoints and rebuild in this design system, even when a brief says "serve verbatim" (PR #296 shipped 30 ad pages with agency CSS; PR #299 had to redo them). Google Ads landing pages use the shared theme in `src/lib/landingPageTheme.ts`.
- The exception is the approved Version C design system (Nov 2026): see [docs/version-c.md](docs/version-c.md). Some Version C pages carry page-specific sections (`pagespecific-*`); run `npx tsx scripts/vc/check-page-specific.ts` before re-templating a group and keep them.
- A UI change is done only when it works at 375, 768 and 1440 wide: one column on mobile, no horizontal overflow, 44px tap targets.
- The internal portal (`/internal`) uses shadcn/ui components only.

## Google Ads
Fruition's Google Ads account 845-729-9561 (customer ID `8457299561`, AUD) is reachable through the user-scope MCP server `google-ads-fruition`, on Edward's machine, not in this repo. Setup and credentials: [docs/google-ads-mcp.md](docs/google-ads-mcp.md).
- Use `google-ads-fruition`, not `google-ads`. The plain `google-ads` server is the Kelin Studio one and cannot see Fruition's account.
- Writes are dry runs by default (`validate_only=true`). Show Edward exactly what will change, get a yes for that specific change, then repeat with `validate_only=false`. Live spend is roughly A$350/day across the AU, UK and US Search campaigns.
- Look up IDs with `search_search` first. Do not guess resource names.
- Experiment (trial) campaigns reject status, budget and date changes. Change the base campaign or end the experiment instead.
- Site conversion tags live in GTM container GTM-PF6XWTL6, not in this repo. The Google Ads conversion ID is `AW-1003400430`.
