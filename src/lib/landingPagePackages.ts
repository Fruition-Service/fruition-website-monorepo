/**
 * "Implementation packages" section for the Google Ads monday.com partner pages
 * (/au, /uk, /us monday-partner). Josh Jebathilak's review, 17 Dec 2026:
 * - Training & Optimisation is 5 hours at A$250/hr, so from A$1,250 one-time.
 * - Lock-Step from A$4,500 one-time (was 7,400).
 * - Deployed Engineer renamed Monthly Support, from A$550 per month.
 * - A Remote / On-site toggle: on-site doubles the hours on the one-time tiers.
 * - Package copy is tool agnostic: no "boards", no monday-only wording, and each
 *   card lists concrete ways to spend the time, with the detail behind a
 *   "See more on this package" disclosure under the CTA.
 * Prices are written in AUD, the currency the review quoted, so the AU page shows
 * them exactly; the site currency runtime converts them for the other markets.
 */
export function implementationPackagesSection(note: string): string {
  return `<section id="packages">
<div class="wrap">
<p class="k">Outcome-focused packages</p>
<h2 class="sec">Implementation packages</h2>
<p class="lede">Three ways to work with us, sized by team and priced per engagement. Remote or on-site, on monday.com, Claude, OpenAI or your CRM: pick the one that fits and your exact fee is confirmed in writing before we start.</p>
${implementationPackageCards()}
<p class="pnote">${note}</p>
</div>
</section>
`
}

/** The cards, the delivery toggle and their disclosures, for pages that keep their own section head (SEA). */
export function implementationPackageCards(): string {
  const arrow = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`
  return `<div class="pkgs-wrap">
<div class="pdel" role="group" aria-label="Delivery"><span class="pdel-l">Delivery</span><input class="pdel-i" type="radio" name="pdelivery" id="pdel-remote" checked><label class="pdel-b" for="pdel-remote">Remote</label><input class="pdel-i" type="radio" name="pdelivery" id="pdel-onsite"><label class="pdel-b" for="pdel-onsite">On-site</label><span class="pdel-n">On-site doubles the hours on the one-time packages</span></div>
<div class="pkgs">
<div class="pkg"><span class="dur">Reset and train</span><h3>Training &amp; Optimisation</h3><span class="size">1 team · up to 25 users</span><div class="pricebox"><span class="from">From</span><div class="price"><span class="pv-r">A$1,250</span><span class="pv-s">A$2,500</span><span class="un">one-time</span></div></div><p class="bf"><b>Best for:</b> teams whose workflows, automations or adoption need a reset, on the tools you already run.</p><ul><li>5 hours of hands-on help, one block or split</li><li>A discovery session plus a team masterclass</li><li>Your existing automations and dashboards tuned up</li></ul><a class="btn" href="#lead">Get started${arrow}</a><details class="pmore"><summary>See more on this package</summary><div class="pmore-b"><p>Five hours with a consultant, spent however your team gets the most value: a discovery session to map how work really runs, a masterclass for the whole team, and the fixes that follow. Remote over Teams or Zoom, or on-site in your office with double the time, 10 hours for A$2,500.</p><ul><li>Discovery session: your current workflow, mapped and agreed</li><li>Up to 5 processes reviewed and cleaned up</li><li>Up to 10 automations tuned or rebuilt</li><li>2 live training sessions, users and admins</li><li>Written handover with the next steps in priority order</li></ul></div></details></div>
<div class="pkg feat"><span class="dur">We build and deploy together</span><h3>Lock-Step</h3><span class="size">1-2 teams · up to 50 users</span><div class="pricebox"><span class="from">From</span><div class="price"><span class="pv-r">A$4,500</span><span class="pv-s">A$9,000</span><span class="un">one-time</span></div></div><p class="bf"><b>Best for:</b> new rollouts and rebuilds of the department workflows your business runs on.</p><ul><li>1-2 department workflows mapped and built</li><li>Up to 8 processes built, 2 live dashboards</li><li>Up to 15 automations plus 1 integration</li></ul><a class="btn" href="#lead">Get quote${arrow}</a><details class="pmore"><summary>See more on this package</summary><div class="pmore-b"><p>We build alongside your team, agree the design before anything is configured, then deploy with you: 4 build sessions, 3 training sessions and 30 days of go-live support. Remote, or on-site with double the time, A$9,000.</p><ul><li>1-2 department workflows mapped end to end</li><li>Solution design signed off before the build</li><li>Up to 8 processes and 2 dashboards built</li><li>Up to 15 automations and 1 integration</li><li>1 data import, for example from spreadsheets or a legacy CRM</li><li>3 training sessions: users, champions and admins</li><li>30 days of go-live support, then a handover and admin guide</li></ul></div></details></div>
<div class="pkg"><span class="dur">Ongoing, embedded</span><h3>Monthly Support</h3><span class="size">Multiple teams · up to 250 users</span><div class="pricebox"><span class="from">From</span><div class="price">A$550<span class="un">per month</span></div></div><p class="bf"><b>Best for:</b> organisations whose processes keep changing and want an expert on call, without hiring one.</p><ul><li>A named consultant on your account</li><li>Change requests back in 2 business days</li><li>A roadmap review every month</li></ul><a class="btn" href="#lead">Get your options${arrow}</a><details class="pmore"><summary>See more on this package</summary><div class="pmore-b"><p>A monthly retainer instead of a project: a named forward deployed consultant who already knows your systems, picking up the changes as they come. Delivered remotely in your working hours.</p><ul><li>A named forward deployed consultant</li><li>Ongoing builds, automations and integrations</li><li>Change requests handled within 2 business days</li><li>Monthly roadmap review with your stakeholders</li><li>Living documentation, updated as you change</li></ul></div></details></div>
</div>
</div>`
}
