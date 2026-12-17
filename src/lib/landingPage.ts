import type { LeadRegion } from "@/lib/leadNotify"
import { ogCardUrl } from "@/lib/metadata"
import { extractProof, mergeQuotes, renderProof, sameLogo, type ProofLogo, type ProofQuote } from "@/lib/landingPageProof"
import { getRegionLogos, REGION_LOGO_KEYS } from "@/sanity/regionLogos"
import { getCaseStudies } from "@/sanity/queries"
import { REGION_PAGES } from "@/data/regionPages"
import { urlFor } from "@/sanity/image"
import { REGION_BOOKING } from "@/lib/regionBooking"
import { renderVideoSection } from "@/lib/landingPageVideo"
import { hasTeamSection, renderTeamSection, withTeamReadMore } from "@/lib/landingPageTeam"
import { RYZE_LANDING_HEAD } from "@/lib/ryzePixel"
import { withEditNotice } from "@/lib/landingPageEditNotice"
import { OAIQ_LANDING_HEAD } from "@/lib/openaiPixel"
import { CLARITY_LANDING_HEAD } from "@/lib/clarity"
import { POSTHOG_LANDING_HEAD } from "@/lib/posthog"
import { currencyScript, pageHasPrice, REGION_CURRENCY, withCurrencyFooter } from "@/lib/currency/inline"
import { bandCopy, ctaTestScript, renderAuditBand, renderClosingBand, renderSocialRow } from "@/lib/landingPageBands"
import { FREE_MAIL_DOMAINS, WORK_EMAIL_MESSAGE } from "@/lib/freeMail"

/**
 * Serving for the Google Ads landing pages under /au, /uk and /us.
 *
 * Those pages are self-contained HTML documents returned from route handlers,
 * so they never pass through `src/app/layout.tsx` and got none of its tags. Until
 * 2026-10-07 that meant no GTM at all on the very pages the ads pointed at: no
 * GA4 page views, no Google Ads tag, and no conversion of any kind. Most of them
 * also shipped with a lead form posting to `#` (submissions silently lost) and a
 * "Calendly embed goes here" placeholder box.
 *
 * `landingPageResponse` fixes all three at serve time, so the page documents
 * stay as authored:
 *
 * - injects the same GTM-PF6XWTL6 container the rest of the site loads;
 * - replaces the `.calendly-box` placeholder with the region's booking calendar
 *   (GTM's Calendly listener then records the booking conversion);
 * - wires any form still posting to `#` to /api/leads, and pushes the same
 *   `generate_lead` dataLayer event as `trackLead()` once the lead is accepted;
 * - adds the site's favicon / touch-icon links (the root layout emits them for
 *   every other page; without them Google Ads showed no logo next to the ad);
 * - adds Open Graph / Twitter tags (built from the page's own title and
 *   description) so a shared link shows a proper preview card;
 * - re-orders the page (`withLandingPageLayout`): hero and form, then the
 *   Client proof band (the main site's testimonial section, see
 *   landingPageProof.ts) in place of the page's own logo strip and quotes, the
 *   rest of the page, and the Calendly booking band last, before the footer.
 * - adds the consultants band (real team headshots, see landingPageTeam.ts) to
 *   pages that ship without a team section of their own.
 *
 * Two performance rules apply to every page it serves:
 *
 * - The response is prerendered at build and revalidated in the background
 *   (`dynamic = "force-static"` + `revalidate = 60` in each ad route). It used
 *   to be a fully dynamic route handler, so every request waited on a Sanity
 *   round trip for the shared quotes: measured TTFB on /us/monday-crm-consulting
 *   was 2.3 to 2.7 s, and since that page's LCP element is the hero heading it
 *   was almost entirely TTFB.
 * - Calendly's widget is fetched when the booking band approaches the viewport
 *   rather than on load. Its booking bundle is 1.45 MB of JS plus 1.29 MB of
 *   CSS inside the frame (Lighthouse measured 4.09 MB total on this page, of
 *   which Calendly was 3.2 MB) and it sits last on the page, after the hero,
 *   the proof band and the consultants band. Nothing about the band changes;
 *   it just stops downloading before anyone has scrolled to it.
 *
 * Pages that already post to /api/leads keep their own handler; they push
 * `generate_lead` themselves.
 */

const GTM_ID = "GTM-PF6XWTL6"

const GTM_HEAD = `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');</script>`

const GTM_BODY = `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${GTM_ID}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`

/** Same icon files the root layout links (src/app/favicon.ico, icon.png, apple-icon.png). */
const ICON_LINKS = `<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/icon.png" type="image/png" sizes="512x512">
<link rel="apple-touch-icon" href="/apple-icon.png" sizes="180x180">`

const CALENDLY_PLACEHOLDER = /<div class="calendly-box">[\s\S]*?<\/div>/

/**
 * Calendly's inline widget for ad landing pages. hide_event_type_details drops
 * Calendly's header block (logo, event name, duration, host), and the small
 * script grows the box to the height Calendly reports for each step, so the
 * booking flow is never clipped inside a fixed-height frame. The 680px
 * height/min-height is the floor until Calendly measures itself.
 */
function calendlyEmbed(url: string): string {
  const embedUrl = `${url}${url.includes("?") ? "&" : "?"}hide_gdpr_banner=1&hide_event_type_details=1`
  return `<style>.lp-calendly{width:100%;min-width:300px;height:680px;min-height:680px;border-radius:14px;overflow:hidden;background:#fff}.lp-calendly iframe{display:block;width:100%;height:100%}</style>
<div class="calendly-inline-widget lp-calendly" data-url="${embedUrl}"></div>
<script>
(function(){
  // Defer widget.js until the booking band is within 800px of the viewport.
  // Calendly's booking bundle is 1.45 MB of JS and 1.29 MB of CSS inside the
  // frame, and this band is the last thing on the page, so loading it on load
  // spent most of an ad page's 4 MB before the visitor had read the headline.
  // The band itself is unchanged: same div, same widget, same height floor.
  var box=document.querySelector('.lp-calendly');
  var loaded=false;
  function load(){
    if(loaded)return;
    loaded=true;
    var s=document.createElement('script');
    s.src='https://assets.calendly.com/assets/external/widget.js';
    s.async=true;
    document.head.appendChild(s);
  }
  if(!box||!('IntersectionObserver' in window)){load();}
  else{
    var io=new IntersectionObserver(function(entries){
      for(var i=0;i<entries.length;i++){
        if(entries[i].isIntersecting){io.disconnect();load();return;}
      }
    },{rootMargin:'800px 0px'});
    io.observe(box);
  }
})();
</script>
<script>
(function(){
  window.addEventListener('message',function(e){
    if(e.origin!=='https://calendly.com')return;
    var d=e.data;
    if(!d||d.event!=='calendly.page_height'||!d.payload)return;
    var h=parseInt(String(d.payload.height),10);
    if(!(h>0))return;
    var boxes=document.querySelectorAll('.lp-calendly');
    for(var i=0;i<boxes.length;i++){
      var f=boxes[i].querySelector('iframe');
      if(!f||f.contentWindow!==e.source)continue;
      var floor=parseFloat(getComputedStyle(boxes[i]).minHeight)||0;
      boxes[i].style.height=Math.max(h,floor)+'px';
    }
  });
})();
</script>`
}

/**
 * Posts every `action="#"` form to /api/leads. Field names vary by page, so
 * everything other than the identity fields travels in `fields`, with phone under
 * "Phone" — the key the monday sink reads for its phone column.
 *
 * Ad pages (`adwords-lp-*` sources) ask for a work email: free mailbox domains
 * are blocked here and again in /api/leads. The forms have no Company field, so
 * the email domain goes to monday as the company. On success the page plays a
 * short ding, shows a spray-paint "You're in!" burst, then scrolls to the
 * Calendly band (#book). Reduced motion skips the burst and jumps straight there.
 */
function leadFormScript(source: string): string {
  return `<style>
.flp-party{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:hidden;animation:flpFade 2.3s ease forwards}
.flp-party::before{content:"";position:absolute;inset:0;background:var(--navy);opacity:.55}
.flp-tag{position:relative;text-align:center;transform:rotate(-7deg) scale(.15);animation:flpPop .55s cubic-bezier(.2,1.6,.45,1) forwards}
.flp-word{position:relative;display:block;font-family:var(--sans);font-weight:900;font-style:italic;font-size:clamp(64px,15vw,168px);line-height:.9;letter-spacing:-.03em;color:var(--amber);-webkit-text-stroke:7px var(--fg);paint-order:stroke fill;text-shadow:7px 7px 0 var(--brand),14px 14px 0 var(--fg)}
.flp-sub{display:inline-block;margin-top:18px;padding:8px 18px;border-radius:999px;background:var(--fg);color:var(--amber);font:800 clamp(15px,2.4vw,22px)/1.2 var(--sans);letter-spacing:.02em;transform:rotate(3deg)}
.flp-drip{position:absolute;top:82%;width:clamp(7px,1.1vw,12px);height:0;border-radius:0 0 8px 8px;background:var(--amber);animation:flpDrip 1.2s .5s ease-in forwards}
.flp-splat{position:absolute;border-radius:50%;transform:scale(0);animation:flpSplat .4s ease-out forwards}
@keyframes flpPop{to{transform:rotate(-7deg) scale(1)}}
@keyframes flpDrip{to{height:clamp(40px,9vw,110px)}}
@keyframes flpSplat{70%{transform:scale(1.15)}to{transform:scale(1)}}
@keyframes flpFade{0%,78%{opacity:1}to{opacity:0}}
</style>
<script>
(function(){
  var SOURCE=${JSON.stringify(source)};
  var WORK_ONLY=SOURCE.indexOf('adwords-lp-')===0;
  var FREE=${JSON.stringify(FREE_MAIL_DOMAINS)};
  var WORK_MSG=${JSON.stringify(WORK_EMAIL_MESSAGE)};
  function domainOf(e){return ((e||'').split('@')[1]||'').toLowerCase();}
  function isFree(e){return FREE.indexOf(domainOf(e))>-1;}
  function reduced(){return window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;}
  // Created inside the submit handler so the browser counts it as user-started audio.
  function audio(){
    try{var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;var c=new AC();if(c.resume)c.resume();return c;}catch(_){return null;}
  }
  function ding(c){
    if(!c)return;
    try{
      var t=c.currentTime+.02;
      [[1318.5,.22],[2637,.07],[1975.5,.05]].forEach(function(p){
        var o=c.createOscillator(),g=c.createGain();
        o.type='sine';o.frequency.value=p[0];
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(p[1],t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+1.3);
        o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+1.35);
      });
      setTimeout(function(){try{c.close();}catch(_){}},1600);
    }catch(_){}
  }
  function toBooking(instant){
    var b=document.getElementById('book');
    if(b)b.scrollIntoView({behavior:instant?'auto':'smooth',block:'start'});
  }
  function celebrate(){
    if(reduced()){setTimeout(function(){toBooking(true);},700);return;}
    var party=document.createElement('div');
    party.className='flp-party';party.setAttribute('aria-hidden','true');
    var tag=document.createElement('div');tag.className='flp-tag';
    tag.innerHTML='<span class="flp-word">You\\u2019re in!</span><span class="flp-sub">Now pick a time below</span>';
    [18,41,63,84].forEach(function(x,i){
      var d=document.createElement('span');d.className='flp-drip';
      d.style.left=x+'%';d.style.animationDelay=(.5+i*.12)+'s';tag.appendChild(d);
    });
    var colours=['var(--amber)','var(--brand)','var(--green)','var(--cta)','var(--cream)'];
    for(var i=0;i<14;i++){
      var s=document.createElement('span');s.className='flp-splat';
      var size=10+Math.round(Math.random()*38);
      s.style.width=s.style.height=size+'px';
      s.style.left=(4+Math.random()*92)+'%';s.style.top=(6+Math.random()*88)+'%';
      s.style.background=colours[i%colours.length];
      s.style.animationDelay=(.15+Math.random()*.5)+'s';
      party.appendChild(s);
    }
    party.appendChild(tag);document.body.appendChild(party);
    setTimeout(function(){party.remove();toBooking(false);},2300);
  }
  var forms=document.querySelectorAll('form');
  forms.forEach(function(f){
    if((f.getAttribute('action')||'')!=='#')return;
    var em=f.querySelector('input[name=email]');
    if(em&&WORK_ONLY)em.addEventListener('input',function(){em.setCustomValidity('');});
    f.addEventListener('submit',function(e){
      e.preventDefault();
      if(em&&WORK_ONLY)em.setCustomValidity(isFree(em.value.trim())?WORK_MSG:'');
      if(f.reportValidity&&!f.reportValidity())return;
      var ac=audio();
      var btn=f.querySelector('button[type=submit],button:not([type])');
      var original=btn?btn.textContent:'';
      var data={};
      new FormData(f).forEach(function(v,k){data[k]=String(v).trim();});
      var fields={};
      Object.keys(data).forEach(function(k){
        if(['name','email','company','website'].indexOf(k)>-1||!data[k])return;
        fields[k==='phone'?'Phone':k]=data[k];
      });
      var email=data.email||'';
      var payload={
        name:data.name||email.split('@')[0]||'AdWords lead',
        email:email,
        company:data.company||(isFree(email)?'':domainOf(email)),
        website:data.website||'',
        source:SOURCE,
        fields:fields
      };
      if(btn){btn.disabled=true;btn.textContent='Sending\\u2026';}
      fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
        .then(function(r){return r.json();})
        .then(function(j){
          if(!j.ok){var err=new Error(j.error||'failed');err.shown=!!j.error;throw err;}
          if(!j.spam)try{(window.dataLayer=window.dataLayer||[]).push({event:'generate_lead',form_source:SOURCE,page_path:location.pathname,lp_cta_variant:window.fruitionLpCta||undefined});}catch(_){}
          if(!j.spam)try{if(window.clarity){clarity('event','enquiry_submitted');clarity('set','form_source',SOURCE);}}catch(_){}
          if(!j.spam)try{if(window.posthog)posthog.capture('lead_submitted',{form_source:SOURCE,page_path:location.pathname});}catch(_){}
          if(!j.spam)try{if(window.fruitionOpenAiLead)window.fruitionOpenAiLead();}catch(_){}
          f.innerHTML='<div role="status" style="text-align:center;padding:18px 0"><div style="font-size:34px;line-height:1">\\u2713</div><h3 style="margin:10px 0 6px;font-size:19px">Request received</h3><p style="font-size:14px;opacity:.75;line-height:1.5">Thanks, a consultant will be in touch within one business day. Want to talk sooner? Pick a time below.</p></div>';
          ding(ac);
          celebrate();
        })
        .catch(function(err){
          if(btn){btn.disabled=false;btn.textContent=original;}
          if(ac)try{ac.close();}catch(_){}
          if(err&&err.shown&&em&&err.message===WORK_MSG){em.setCustomValidity(WORK_MSG);f.reportValidity&&f.reportValidity();return;}
          alert('Sorry, something went wrong sending your request. Please email hello@fruitionservices.io instead.');
        });
    });
  });
})();
</script>`
}

const REGION_LABEL: Record<LeadRegion, string> = {
  APAC: "Australia",
  SEA: "Singapore",
  IND: "India",
  NA: "US",
  UK: "UK",
}

/** og:locale per ad region. ISO language_TERRITORY: en_GB for the UK, en_US for the US. */
export const REGION_OG_LOCALE: Record<LeadRegion, string> = {
  APAC: "en_AU",
  SEA: "en_SG",
  IND: "en_IN",
  NA: "en_US",
  UK: "en_GB",
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
}

/** Social preview tags for pages that were authored without any. */
function socialTags(html: string, region: LeadRegion, locale: string): string {
  const decode = (v: string) =>
    v.replace(/&amp;/g, "&").replace(/&mdash;/g, "\u2014").replace(/&ndash;/g, "\u2013").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "")
  const description = decode(html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ?? "")
  if (!title) return ""
  const image = ogCardUrl(title, "", `monday.com Partner · ${REGION_LABEL[region]}`)
  const tags = [
    ["property", "og:type", "website"],
    ["property", "og:site_name", "Fruition"],
    ["property", "og:locale", locale],
    ["property", "og:title", title],
    ["property", "og:description", description],
    ["property", "og:image", image],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["name", "twitter:card", "summary_large_image"],
    ["name", "twitter:title", title],
    ["name", "twitter:description", description],
    ["name", "twitter:image", image],
  ]
  return tags
    .filter(([, , v]) => v)
    .map(([attr, key, v]) => `<meta ${attr}="${key}" content="${escapeAttr(v)}">`)
    .join("\n")
}

function ogLocaleTag(locale: string): string {
  return `<meta property="og:locale" content="${escapeAttr(locale)}">`
}

/**
 * Index just past the element that opens at `start`, counting nested tags of
 * the same name. -1 if it never closes.
 */
function elementEnd(html: string, start: number, tag: string): number {
  const re = new RegExp(`<${tag}\\b|</${tag}>`, "gi")
  re.lastIndex = start
  let depth = 0
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0].startsWith("</") ? -1 : 1
    if (depth === 0) return m.index + m[0].length
  }
  return -1
}

/** Removes the first element matched by `open`; returns the html and where it stood. */
function cut(html: string, open: RegExp, tag: string): { html: string; at: number; removed: string } {
  const m = open.exec(html)
  if (!m) return { html, at: -1, removed: "" }
  const end = elementEnd(html, m.index, tag)
  if (end < 0) return { html, at: -1, removed: "" }
  return { html: html.slice(0, m.index) + html.slice(end), at: m.index, removed: html.slice(m.index, end) }
}

/** The regional page whose "Our clients" copy goes under each ad page's logo wall. */
const REGION_CLIENTS: Record<LeadRegion, keyof typeof REGION_PAGES> = {
  APAC: "monday-partner-australia",
  UK: "monday-partner-uk",
  NA: "monday-partner-us",
  SEA: "monday-partner-singapore",
  IND: "monday-partner-india",
}

/**
 * Section order for every landing page template: hero (with the lead form),
 * client logos with the regional "Our clients" title and description under
 * them, Client proof quotes, the page's own sections, then the Calendly band
 * last. Pure, exported for tests.
 */
export function withLandingPageLayout(
  html: string,
  sharedQuotes: ProofQuote[] = [],
  region?: LeadRegion,
  source?: string,
  fillLogos: ProofLogo[] = [],
): string {
  if (html.includes('class="lpp"') || html.includes('class="lpp ')) return html
  const proof = extractProof(html)

  // 1. The logo strip right under the hero becomes the proof band.
  let step = cut(html, /<div class="clients">/, "div")
  if (step.at < 0) step = cut(html, /<div class="trust">/, "div")
  let out = step.html
  let anchor = step.at

  // 2. The page's own "Client proof" section is folded into it (its rating tiles are dropped).
  const proofSection = /<section\b[^>]*>(?:(?!<section\b)[\s\S])*?<p class="k">Client proof<\/p>/.exec(out)
  if (proofSection) {
    const end = elementEnd(out, proofSection.index, "section")
    if (end > 0) {
      out = out.slice(0, proofSection.index) + out.slice(end)
      if (proofSection.index < anchor) anchor -= end - proofSection.index
    }
  }

  const clients = region ? REGION_PAGES[REGION_CLIENTS[region]].clients : undefined
  // Two full rows of logos: the page's own first, topped up from the region's curated wall.
  const logos = [...proof.logos]
  for (const l of fillLogos) {
    if (logos.length >= 12) break
    if (!logos.some((x) => sameLogo(x, l))) logos.push(l)
  }
  const band = renderProof({
    ...proof,
    logos,
    quotes: mergeQuotes(proof.quotes, sharedQuotes),
    logosHeading: clients?.heading,
    // Ad pages follow the no-dash writing rule; the shared region data keeps its own punctuation.
    logosLead: clients?.lead?.replace(/\s*[\u2014\u2013]\s*/g, ", "),
  })
  if (anchor < 0) {
    // No logo strip: put the band straight after the hero.
    const hero = /<(section|header) class="hero"/.exec(out)
    anchor = hero ? elementEnd(out, hero.index, hero[1]) : -1
  }
  let insertAt = -1
  if (anchor >= 0) {
    // The Star Aviation case study video sits directly above the proof band.
    const block = renderVideoSection() + band
    out = out.slice(0, anchor) + block + out.slice(anchor)
    insertAt = anchor + block.length
  }

  // 3. Consultants band, straight under the proof band. Pages that already carry
  //    a curated team section (the region partner pages) keep their own copy.
  if (region && !hasTeamSection(html)) {
    const team = renderTeamSection(region)
    if (insertAt >= 0) {
      out = out.slice(0, insertAt) + team + out.slice(insertAt)
    } else {
      const footer = out.search(/<footer\b/)
      out =
        footer >= 0
          ? `${out.slice(0, footer)}${team}\n${out.slice(footer)}`
          : out.replace(/<\/body>/i, `${team}\n</body>`)
    }
  }

  // 4. The booking band moves to the end, just before the footer.
  const booking = cut(out, /<section class="final" id="book">/, "section")
  if (booking.removed) {
    const footer = booking.html.search(/<footer\b/)
    out =
      footer >= 0
        ? `${booking.html.slice(0, footer)}${booking.removed}\n\n${booking.html.slice(footer)}`
        : booking.html.replace(/<\/body>/i, `${booking.removed}\n</body>`)
  }
  return withTeamReadMore(withRhythm(withBands(withFaq(out), region, source)))
}

export const FAQ_CONTACT_LEAD = "Prefer a person? A consultant will answer in one business day."
export const FAQ_CONTACT_EMAIL = "contact@fruitionservices.io"

/**
 * 4b. The FAQ, laid out as the site's FaqAccordion: the page's own eyebrow,
 *     heading and lede in a sticky left column with the "prefer a person"
 *     contact line under them, and its questions in a numbered list on the
 *     right, all closed. Pure transform, exported for tests; idempotent.
 */
export function withFaq(html: string): string {
  if (html.includes('class="lp-faq-head"')) return html
  // Skip package disclosures (<details class="pmore">): the FAQ is the first
  // plain question block.
  const first = html.search(/<details(?!\s+class=)/)
  if (first < 0) return html
  const at = html.lastIndexOf("<section", first)
  const end = at < 0 ? -1 : elementEnd(html, at, "section")
  if (end < 0) return html
  const m = /^<section([^>]*)>\s*<div class="wrap">([\s\S]*?)(<details[\s\S]*<\/details>)\s*<\/div>\s*<\/section>$/.exec(
    html.slice(at, end),
  )
  if (!m) return html
  const cls = /class="([^"]*)"/.exec(m[1])?.[1] ?? ""
  const classes = ["lp-faq", ...cls.split(/\s+/).filter(Boolean)].join(" ")
  const head = m[2]
    .trim()
    .replace(/<p class="k">/, '<p class="lp-faq-k">')
    .replace(/<p class="lede">/, '<p class="lp-faq-lede">')
  const list = m[3].replace(/<details open>/g, "<details>")
  const section = `<section class="${classes}" id="faq">
<div class="wrap">
<div class="lp-faq-head">
${head}
<div class="lp-faq-ask"><p>${FAQ_CONTACT_LEAD}</p><a href="mailto:${FAQ_CONTACT_EMAIL}">${FAQ_CONTACT_EMAIL} \u2192</a></div>
</div>
<div class="lp-faq-list">
${list}
</div>
</div>
</section>`
  return html.slice(0, at) + section + html.slice(end)
}

/**
 * 5. The shared bands (landingPageBands.ts): the dark banner after the stats
 *    strip, page-specific booking copy, the purple closing band before the
 *    footer and the footer's social row. Pages without a copy entry are left as
 *    they are.
 */
function withBands(html: string, region?: LeadRegion, source?: string): string {
  const copy = region && source ? bandCopy(source, region) : undefined
  if (!copy) return html
  let out = html
  const BOOK = /<section class="(?:final|close-band)" id="book">/
  // Band CTAs go back to the lead form; the consulting template's forms sit in the booking band.
  const target = out.includes('id="lead"') ? "#lead" : "#book"

  // Dark banner: after the stats strip, or else before the last section ahead of the booking band.
  const stats = /<section class="stats">/.exec(out)
  let auditAt = stats ? elementEnd(out, stats.index, "section") : -1
  if (auditAt < 0) {
    const book = out.search(BOOK)
    const before = book >= 0 ? out.slice(0, book) : out
    auditAt = before.lastIndexOf("<section")
  }
  if (auditAt > 0) out = out.slice(0, auditAt) + renderAuditBand(copy, target) + out.slice(auditAt)

  const book = BOOK.exec(out)
  if (book) {
    const end = elementEnd(out, book.index, "section")
    let band = out.slice(book.index, end)
    const [plain, acc, lead] = copy.booking
    band = band.replace(/<h2\b[^>]*>[\s\S]*?<\/h2>/, `<h2>${plain} <em>${acc}</em></h2>`)
    band = band.replace(/(<\/h2>\s*)<p\b[^>]*>[\s\S]*?<\/p>/, `$1<p class="lede">${lead}</p>`)
    out = out.slice(0, book.index) + band + out.slice(end)
  }

  const phone = /<a class="phone" href="(tel:[^"]+)">([^<]+)<\/a>/.exec(out)
  const closing = renderClosingBand(copy, phone ? { href: phone[1], label: phone[2] } : undefined, target)
  const FOOT = /<footer\b|<div class="foot">/
  const footer = out.search(FOOT)
  if (footer >= 0) {
    out = `${out.slice(0, footer)}${closing}\n${out.slice(footer)}`
    const f = out.search(FOOT)
    const tag = out.startsWith("<footer", f) ? "footer" : "div"
    const close = elementEnd(out, f, tag)
    const inner = out.lastIndexOf("</div>", close - (tag === "div" ? 7 : 1))
    const at = tag === "footer" ? inner : close - "</div>".length
    if (at > f) out = out.slice(0, at) + renderSocialRow() + out.slice(at)
  }
  return out
}

/** Pure transform, exported for tests. */
/**
 * 6. Alternating section backgrounds, as on the site: after the hero the
 *    sections alternate tinted and white. The stats strip and the dark banner
 *    take the colour of the section before them, and the pages' own inline
 *    tint (with its squeezed 46px padding) gives way to the shared rhythm.
 */
function withRhythm(html: string): string {
  const hero = /<(section|header) class="hero"/.exec(html)
  if (!hero) return html
  const stopIn = (doc: string) => {
    const b = doc.search(/<section class="(?:final|close-band)" id="book">/)
    return b >= 0 ? b : doc.search(/<footer\b|<div class="foot">/)
  }
  let out = html
  let pos = elementEnd(out, hero.index, hero[1])
  let alt = false
  let first = true
  for (;;) {
    const at = out.indexOf("<section", pos)
    const stop = stopIn(out)
    if (at < 0 || (stop >= 0 && at >= stop)) break
    const tagEnd = out.indexOf(">", at) + 1
    let tag = out.slice(at, tagEnd)
    const cls = /class="([^"]*)"/.exec(tag)?.[1] ?? ""
    const inherit = /\b(stats|lp-audit-sec)\b/.test(cls)
    if (!inherit) alt = first ? true : !alt
    first = false
    tag = tag.replace(/\sstyle="[^"]*background:var\(--tint\)[^"]*"/, "")
    const classes = cls.split(/\s+/).filter((c) => c && c !== "alt")
    if (alt) classes.push("alt")
    tag = /class="/.test(tag)
      ? tag.replace(/class="[^"]*"/, classes.length ? `class="${classes.join(" ")}"` : "")
      : classes.length
        ? tag.replace("<section", `<section class="${classes.join(" ")}"`)
        : tag
    tag = tag.replace(/\s+>/, ">")
    out = out.slice(0, at) + tag + out.slice(tagEnd)
    pos = elementEnd(out, at, "section")
    if (pos < 0) break
  }
  return out
}

/**
 * Display currency on a priced ad page: the shared runtime as an inline script
 * (defaulting to the page's own market) plus the currency control in the
 * footer. Pages without an explicit price get neither.
 */
export function withDisplayCurrency(html: string, region: LeadRegion): string {
  if (!pageHasPrice(html)) return html
  const code = REGION_CURRENCY[region]
  let out = withCurrencyFooter(html, code)
  out = out.replace(/<\/body>/i, `${currencyScript(code)}\n</body>`)
  return out
}

export function withLandingPageTracking(
  html: string,
  { source, region }: { source: string; region: LeadRegion },
): string {
  let out = html
  out = out.replace(/<head([^>]*)>/i, (m) => `${m}\n${GTM_HEAD}\n${RYZE_LANDING_HEAD}\n${OAIQ_LANDING_HEAD}\n${CLARITY_LANDING_HEAD}\n${POSTHOG_LANDING_HEAD}`)
  if (!/<link[^>]+rel="(?:shortcut )?icon"/i.test(out)) {
    out = out.replace(/<\/head>/i, `${ICON_LINKS}\n</head>`)
  }
  // The region owns og:locale: drop any the page brought so exactly one is emitted.
  out = out.replace(/[ \t]*<meta\s+property="og:locale"[^>]*>[ \t]*\r?\n?/gi, "")
  const locale = REGION_OG_LOCALE[region]
  if (!/property="og:image"/i.test(out)) {
    const tags = socialTags(out, region, locale)
    if (tags) out = out.replace(/<\/head>/i, `${tags}\n</head>`)
  }
  if (!out.includes('property="og:locale"')) {
    out = out.replace(/<\/head>/i, `${ogLocaleTag(locale)}\n</head>`)
  }
  out = out.replace(/<body([^>]*)>/i, (m) => `${m}\n${GTM_BODY}`)
  out = out.replace(CALENDLY_PLACEHOLDER, calendlyEmbed(REGION_BOOKING[region].calendlyUrl))
  if (!out.includes("/api/leads")) {
    out = out.replace(/<\/body>/i, `${leadFormScript(source)}\n</body>`)
  }
  const cta = ctaTestScript(source)
  if (cta) out = out.replace(/<\/body>/i, `${cta}\n</body>`)
  return out
}

/**
 * The client quotes the regional pages show (caseStudy docs with a quote),
 * cached per Worker isolate for 10 minutes. A Sanity failure only drops them:
 * the page still renders with its own quotes.
 */
let sharedQuotesCache: { at: number; quotes: ProofQuote[] } | null = null
const SHARED_QUOTES_TTL = 10 * 60 * 1000

async function sharedQuotes(): Promise<ProofQuote[]> {
  if (sharedQuotesCache && Date.now() - sharedQuotesCache.at < SHARED_QUOTES_TTL) return sharedQuotesCache.quotes
  try {
    const docs: {
      quote?: string
      clientName?: string
      clientRole?: string
      clientCompany?: string
      profilePhoto?: { asset?: { _ref?: string } }
    }[] = (await getCaseStudies()) ?? []
    const quotes = docs
      .filter((d) => d.quote?.trim())
      .map((d) => ({
        quote: d.quote!.trim(),
        authorName: d.clientName,
        authorRole: d.clientRole,
        company: d.clientCompany,
        photoUrl: d.profilePhoto?.asset?._ref
          ? urlFor(d.profilePhoto).width(92).height(92).fit("crop").auto("format").url()
          : undefined,
      }))
    sharedQuotesCache = { at: Date.now(), quotes }
    return quotes
  } catch (err) {
    console.error("[landing-page] shared quotes unavailable", err)
    return sharedQuotesCache?.quotes ?? []
  }
}

const REGION_LOGO_TTL = 10 * 60 * 1000
const regionLogoCache = new Map<LeadRegion, { at: number; logos: ProofLogo[] }>()

/** The region's curated client wall from Sanity, as plain image URLs for the ad pages' logo grid. */
async function regionFillLogos(region: LeadRegion): Promise<ProofLogo[]> {
  const hit = regionLogoCache.get(region)
  if (hit && Date.now() - hit.at < REGION_LOGO_TTL) return hit.logos
  try {
    // The region's own wall first, then the other regions' walls (all real, approved
    // client logos) so every page can fill two full rows.
    const own = REGION_CLIENTS[region]
    const keys = [own, ...REGION_LOGO_KEYS.filter((k) => k !== own)]
    const sets = await Promise.all(keys.map((k) => getRegionLogos(k).catch(() => null)))
    const logos: ProofLogo[] = []
    for (const l of sets.flatMap((s) => s?.logos ?? [])) {
      if (!l.alt || !l.image || logos.some((x) => x.alt.toLowerCase() === l.alt!.toLowerCase())) continue
      logos.push({ src: urlFor(l.image).width(260).fit("max").auto("format").url(), alt: l.alt })
    }
    regionLogoCache.set(region, { at: Date.now(), logos })
    return logos
  } catch (err) {
    console.error("[landing-page] region logos unavailable", err)
    return hit?.logos ?? []
  }
}

export async function landingPageResponse(
  html: string,
  opts: { source: string; region: LeadRegion },
): Promise<Response> {
  const [quotes, fill] = await Promise.all([sharedQuotes(), regionFillLogos(opts.region)])
  const laidOut = withLandingPageLayout(html, quotes, opts.region, opts.source, fill)
  return new Response(withEditNotice(withLandingPageTracking(withDisplayCurrency(laidOut, opts.region), opts)), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Paid-traffic page: must stay out of organic search.
      "X-Robots-Tag": "noindex",
    },
  })
}
