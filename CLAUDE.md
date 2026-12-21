# Fruition website

Deployed as a single Cloudflare Worker via OpenNext. Content comes from Sanity. Full map: [docs/architecture.md](docs/architecture.md).

Verify with `npm test && npm run typecheck && npm run lint` before saying a change is done. `npm run build` takes about 2 minutes and is only needed for build-shape changes (next.config, deps, route structure).

## Gotchas
- `production` is the mainline branch. There is no `main`. Branch from it, PR into it, squash-merge. Feature branches drift behind fast: rebase before you assume a conflict is real.
- `npm run build` fetches live Sanity data. `getaddrinfo ENOTFOUND *.apicdn.sanity.io` is a network failure, not your code. Retry before debugging.
- Do not hand-edit `src/redirects.ts`: it holds 892 generated Wix redirects. New redirects go in `auditRedirects` in `next.config.ts`.
- An unknown `/partnerships/<slug>` returns 200 with an empty shell, not a 404, so link checkers miss nav links to missing pages. Check page files exist by hand.
- Do not call `headers()` or `cookies()` in `src/app/layout.tsx`. A dynamic API in the root layout makes every route dynamic; it held the site at `no-store` with 1.4 to 2.3s TTFB until 2026-08-21. Check the build's static/dynamic counts after layout changes.
- The Marketa blog pipeline lives in `marketa-monorepo`, not here. Ignore older docs that say otherwise.

## Design rules
UI work follows [DESIGN.md](DESIGN.md) and [PRODUCT.md](PRODUCT.md); a hook enforces them on edits under `src/`.
- Semantic tokens from `src/app/globals.css` only: no raw hex, no inline `style` for layout or type.
- Exactly three breakpoints: base, `md:` (768px), `lg:` (1024px).
- Poppins and JetBrains Mono only.
- Do not rewrite page copy or Sanity content during visual work.
- The internal portal (`/internal`) uses shadcn/ui components only.
