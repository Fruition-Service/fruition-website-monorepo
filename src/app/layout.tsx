import type { Metadata, Viewport } from "next"
import Script from "next/script"
import { Poppins, JetBrains_Mono } from "next/font/google"
import "./globals.css"
import "@/styles/vc/chrome.css"
import "@/styles/vc/booking-call.css"
import "@/styles/ctaBlue.css"
import "@/styles/palette.css"
import Navbar from "@/components/Navbar"
import Footer from "@/components/Footer"
import { OfficeStrapProvider } from "@/components/OfficeStrapProvider"
import { CallOfficesProvider } from "@/components/CallOfficesProvider"
import NavigationProgress from "@/components/NavigationProgress"
import CookieNotice from "@/components/CookieNotice"
import SiteFrame from "@/components/SiteFrame"
import CtaClickTracker from "@/components/CtaClickTracker"
import BookingEventTracker from "@/components/BookingEventTracker"
import { OAIQ_LOADER } from "@/lib/openaiPixel"
import InPageBookingLinks from "@/components/InPageBookingLinks"
import EditModeLoader from "@/components/edit/EditModeLoader"
import CurrencyRuntime from "@/components/currency/CurrencyRuntime"
import AwardBanner from "@/components/home/AwardBanner"
import { SiteCopyProvider } from "@/components/SiteCopyProvider"
import { toSiteCopy } from "@/lib/siteCopy"
import { ThemeProvider } from "@/components/ThemeProvider"
import RegionLocalBusinessSchema from "@/components/region/RegionLocalBusinessSchema"
import { getSiteSettings } from "@/sanity/queries"
import { inlineBrandNavIcons } from "@/lib/navBrandIcons"
import { getPartners, partnerBadgeMap } from "@/sanity/partners"
import { PartnerBadgesProvider } from "@/components/PartnerBadgesProvider"
import { bookingHref } from "@/lib/bookingLink"
import { applyNavPreview } from "@/lib/navPreview"
import { officeStrap } from "@/data/offices"
import { urlFor } from "@/sanity/image"
import { buildOgMetadata, defaultOgImage } from "@/lib/metadata"
import { POSTHOG_INTERNAL_TAG } from "@/lib/internalVisitor"
// Ryze pixel (key rz_pk_..., public): loader and key live in src/lib/ryzePixel.ts
// because the ad landing pages load the same pixel.
import { RYZE_LOADER } from "@/lib/ryzePixel"
import { CLARITY_LOADER } from "@/lib/clarity"



// RB2B loader. Disclosure of B2B visitor identification lives in
// /data-privacy and /terms-and-conditions. RB2B handles region-level
// suppression server-side per the account's compliance settings.
//
// Opt-out gate: visitors who clicked "Decline" in <CookieNotice /> get a
// "declined" value under this localStorage key, which suppresses the loader on
// every later visit. Keep the key in sync with src/components/CookieNotice.tsx.
const REB2B_LOADER = `(function(){try{if(window.localStorage.getItem("fruition-visitor-consent")==="declined")return;}catch(e){}!function(key){if(window.reb2b)return;window.reb2b={loaded:true};var s=document.createElement("script");s.async=true;s.src="https://ddwl4m2hdecbv.cloudfront.net/b/"+key+"/"+key+".js.gz";document.getElementsByTagName("script")[0].parentNode.insertBefore(s,document.getElementsByTagName("script")[0]);}("9NMMZHR9W0NW");})();`

// Google Tag Manager. Container GTM-PF6XWTL6 is the single tagging surface
// for the site: it carries the two GA4 Google Tags, the Google Ads tag
// (AW-1003400430), and the Calendly booking conversion — tag, trigger and the
// postMessage listener that fires it. Nothing about measurement lives in this
// repo any more, so Benjie can change what is tracked without a deploy.
//
// What used to be here: a hand-rolled `gtag.js` snippet plus a
// <CalendlyBookingTracker /> React listener, both carrying hard-coded Google
// Ads IDs. See the container for their replacements.
const GTM_ID = "GTM-PF6XWTL6"

// Umami — cookieless, no personal data, so it needs no consent gate (it is less
// invasive than the GA4 tag already running through GTM above). The website id
// is public (it ships in every page's HTML), so it is hardcoded like the OpenAI
// pixel id: CI never passed NEXT_PUBLIC_UMAMI_WEBSITE_ID at build time. Umami
// Cloud account edward@fruitionservices.io, US region.
// NEXT_PUBLIC_UMAMI_SCRIPT_URL points at a self-hosted instance.
const UMAMI_WEBSITE_ID =
  process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID || "bd3e100e-72c8-4a57-b32d-a4f27c52f956"
// data-before-send hook: drop portal / Studio / test-page views (same paths
// Clarity skips) so internal use never inflates the public numbers.
const UMAMI_BEFORE_SEND = `window.umamiBeforeSend=function(t,p){try{if(/^\\/(internal|studio)(\\/|$)/.test(location.pathname))return false;}catch(e){}return p;};`
const UMAMI_SCRIPT_URL =
  process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL || "https://cloud.umami.is/script.js"
// Injects gtm.js only. The dataLayer and its gtm.start entry are set up by
// DEFERRED_ANALYTICS below, which decides when this runs.
const GTM_LOADER = `(function(d,i){var f=d.getElementsByTagName('script')[0],
j=d.createElement('script');j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;
f.parentNode.insertBefore(j,f);})(document,'${GTM_ID}');`


// OpenAI Ads pixel (oaiq): OAIQ_LOADER lives in src/lib/openaiPixel.ts, behind
// the same fruition-visitor-consent gate as REB2B.

// Microsoft Clarity: CLARITY_LOADER lives in src/lib/clarity.ts. It records
// only on the live hosts (www.fruitionservices.io and the apex), honours the
// fruition-visitor-consent gate and never loads on the portal or the Studio.
// PostHog (org "Fruition Services", project "fruitionservices.io" 693212, US
// cloud, owner edward@fruitionservices.io): product analytics, session replay,
// heatmaps and web vitals. The phc_ key is a public ingestion key (it ships in
// every page's HTML), so it is hardcoded like the Clarity and OpenAI ids.
// Honours the same fruition-visitor-consent gate as REB2B, keep in sync with
// src/components/CookieNotice.tsx, and skips the portal and the embedded
// Studio like Clarity. Replays mask every input.
// person_profiles "identified_only": anonymous visitors cost no person profile.
// POSTHOG_INTERNAL_TAG marks staff/QA browsers `internal: true` (see
// src/lib/internalVisitor.ts) so the project's test filter drops them.
const POSTHOG_KEY = "phc_kQrn7uDvZwqM3ufvBn2QmP7Lm97RscjApS7gbcKMF6dt"
const POSTHOG_LOADER = `(function(){try{if(window.localStorage.getItem("fruition-visitor-consent")==="declined")return;}catch(e){}
if(/^\\/(internal|studio)(\\/|$)/.test(window.location.pathname))return;
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
posthog.init("${POSTHOG_KEY}",{api_host:"https://us.i.posthog.com",ui_host:"https://us.posthog.com",defaults:"2025-05-24",person_profiles:"identified_only",session_recording:{maskAllInputs:true}});
${POSTHOG_INTERNAL_TAG}
})();`

// Everything below is measurement or visitor-identification tooling: no visitor
// can see any of it, and none of it is needed to paint or hydrate the page.
//
// #376 held RB2B, the OpenAI pixel, Clarity and PostHog until load plus an idle
// slot. That was not enough: they and GTM still ran inside Lighthouse's
// time-to-interactive window, and GTM alone (gtm.js plus three gtag.js builds
// for two GA4 properties and Google Ads, 696 KiB) cost 533 ms of blocking time
// on the mobile homepage (TBT 720 ms, perf 68 on 30 Oct 2026).
//
// Now one bootstrap holds all of them (plus the Ryze pixel), GTM included,
// until the page has finished loading (the load event plus a short idle slot,
// requestIdleCallback where available, else a ~200 ms timeout). Interactions
// no longer arm it early: a real visitor scrolls about a second in, while the
// hero images and fonts are still arriving on the same connection, so arming on
// scroll dropped GTM's 696 KiB of script into the middle of first load and
// pushed completion from ~4 s to ~10 s on a throttled mobile connection
// (measured 2026-12-07 on /monday-partner-australia). Once loading is done an
// interaction still starts it immediately, so anyone who engages is tracked.
// The 7 s-after-load timer and the 15 s last-resort timer remain as fallbacks,
// and a stalled subresource still cannot hold analytics off forever. The trade:
// nothing is recorded during the first few seconds of a visit, which is the
// price of a fast first load. The dataLayer is created up front, so CTA and lead
// events pushed before GTM arrives are queued and replayed when it loads (the
// Ryze queue window.ryzeq likewise), and gtm.start keeps the real page start
// time. Consent gate and per-path exclusions still live inside each loader.
const DEFERRED_ANALYTICS = `(function(){
window.dataLayer=window.dataLayer||[];
window.ryzeq=window.ryzeq||[];
var t0=new Date().getTime();
function start(){window.dataLayer.push({'gtm.start':t0,event:'gtm.js'});${GTM_LOADER}${REB2B_LOADER}${OAIQ_LOADER}${CLARITY_LOADER}${POSTHOG_LOADER}${RYZE_LOADER}}
var ran=false;
var EVENTS=["scroll","pointerdown","keydown","touchstart","mousemove","wheel"];
function arm(){if(ran)return;ran=true;for(var i=0;i<EVENTS.length;i++)window.removeEventListener(EVENTS[i],arm,true);start();}
// Interactions are only listened for once the page has loaded, so a scroll or
// tap during first load no longer pulls the third parties in early.
function permit(){for(var i=0;i<EVENTS.length;i++)window.addEventListener(EVENTS[i],arm,{capture:true,passive:true,once:true});
if(window.requestIdleCallback)window.requestIdleCallback(function(){arm();},{timeout:2500});else setTimeout(arm,200);}
function later(){permit();setTimeout(arm,7000);}
if(document.readyState==="complete")later();else window.addEventListener("load",later,{once:true});
// Last resort: a stalled subresource must not stop analytics loading forever.
setTimeout(arm,15000);
})();`

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["200", "300", "400", "500", "600", "700"],
})

// The mono accent voice (DESIGN.md): eyebrows, tags, stats, pricing metadata.
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
})

// Light-only: declaring a single scheme also stops browsers (notably mobile
// Chrome/Android) from auto-inverting the page.
export const viewport: Viewport = {
  colorScheme: "light",
}

// Cap the CDN cache TTL for the whole site.
//
// Fully-static (prerendered) pages otherwise ship `Cache-Control:
// s-maxage=31536000` (one year), so Cloudflare keeps serving the build-time
// HTML and NEW deploys don't appear live until the entry is evicted or the
// cache is purged by hand — that's why sticky-CTA/content fixes lagged prod.
// Setting a route-segment `revalidate` turns these into ISR and lowers the
// header to `s-maxage=60, stale-while-revalidate=...`, so a deploy self-heals
// within ~a minute. Because the lowest `revalidate` in a route wins, this
// applies site-wide from the root layout (a new page can't re-introduce the
// 1-year cache by forgetting to set it). `force-dynamic` routes (the /internal
// admin) are unaffected. Blog post/author pages drop from 3600s to 60s —
// harmless (fresher, negligible extra revalidation).
//
// NOTE: this only governs cache entries written from here on. Existing 1-year
// entries must be cleared once with a Cloudflare "Purge Everything" AFTER this
// ships; thereafter the site stays fresh on its own.
export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const [s, ogImage] = await Promise.all([getSiteSettings(), defaultOgImage()])
  return {
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fruitionservices.io",
    ),
    title: s?.defaultSeoTitle,
    description: s?.defaultSeoDescription,
    ...buildOgMetadata({
      title: s?.defaultSeoTitle,
      description: s?.defaultSeoDescription,
      path: "/",
      image: ogImage,
    }),
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    verification: {
      google: [
        "h7rPggK-qoBgzjiEXeiHKaKsYbQI2LjippLHnlizyp8",
        "SNyBhKEoT5fNsGG4BxYuy2XLiTubLFfvDvVbZwwpb8c",
        "jyOeWAMmPK3KH3Fwf4vm55PLSK-wBwKarqv_BG5xHbk",
      ],
    },
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [siteSettings, partners] = await Promise.all([getSiteSettings(), getPartners()])

  // Local preview of the Version C menu and footer without writing to Sanity
  // (dev only, see src/lib/navPreview.ts and scripts/seed-nav-vc.ts).
  await applyNavPreview(siteSettings)
  // Brand-purple nav icons render inline in currentColor so they follow the
  // palette (Blue mode); partner logos stay as uploaded. See src/lib/navBrandIcons.ts.
  await inlineBrandNavIcons(siteSettings)

  const siteCopy = toSiteCopy(siteSettings?.copy)

  const BASE =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.fruitionservices.io"
  // Authority profiles that are not social accounts, so they are not in the
  // CMS social list, but that entity-resolution reads as corroborating links.
  // Keep this to profiles that actually exist and stay reachable: a sameAs
  // pointing at a 404 is worse for disambiguation than one fewer link.
  const AUTHORITY_PROFILES = ["https://github.com/Fruition-Service"]
  const socials = Array.from(
    new Set([
      ...(Array.isArray(siteSettings?.socialLinks)
        ? (siteSettings.socialLinks as Array<{ href?: string }>)
            .map((l) => l?.href)
            .filter((h): h is string => Boolean(h) && /^https?:/i.test(h as string))
        : []),
      ...AUTHORITY_PROFILES,
    ]),
  )
  // Contact and address for the Organization block. The office list is owned by
  // the CMS (see src/data/offices.ts), so read the head office out of it rather
  // than restating the address in code. Head office is matched by label, with
  // the first office as the fallback if the label is ever renamed.
  const offices = (siteSettings?.offices ?? []) as Array<{
    city?: string
    label?: string
    address?: string
    phone?: string
  }>
  const headOffice = offices.find((o) => o?.label === "Head Office") ?? offices[0]
  const addressParts = (headOffice?.address ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
  const contactEmail = siteSettings?.contactEmail || "contact@fruitionservices.io"
  const contactPhone = siteSettings?.phone || headOffice?.phone
  // Countries with an office, in the CMS order, for areaServed.
  const areaServed = ["Australia", "United States", "United Kingdom", "Singapore", "India", "Philippines"]

  let logoUrl = `${BASE}/og-image.png`
  try {
    if (siteSettings?.logo) logoUrl = urlFor(siteSettings.logo).width(512).url()
  } catch {
    logoUrl = `${BASE}/og-image.png`
  }
  const partnerMemberships = partners
    .filter((p) => p.name && p.href)
    .map((p) => ({ "@type": "Organization", name: p.name, url: p.href!.startsWith("http") ? p.href : `${BASE}${p.href}` }))
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${BASE}/#organization`,
        name: "Fruition",
        url: BASE,
        logo: logoUrl,
        description:
          "Fruition is a consulting and implementation firm across monday.com (Platinum Partner), Atlassian, HubSpot, and AI platforms, serving Australia, the UK, and the US.",
        // §05 AEO: entity signals for every practice, not just monday.com
        knowsAbout: [
          "monday.com",
          "monday CRM",
          "Atlassian",
          "Jira",
          "Confluence",
          "Jira Service Management",
          "HubSpot",
          "AI consulting",
          "Anthropic Claude",
          "OpenAI ChatGPT",
          "Microsoft Copilot",
          "Google Gemini",
          "Google Cloud",
          "AWS Bedrock",
          "n8n",
          "Make",
          "Zapier",
          "Aircall",
          "Twilio",
        ],
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Consulting services",
          itemListElement: [
            {
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: "monday.com consulting & implementation", url: `${BASE}/monday-partner-australia` },
            },
            {
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: "AI consulting & implementation", url: `${BASE}/ai-consulting` },
            },
            {
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: "Atlassian consulting", url: `${BASE}/atlassian-consulting` },
            },
            {
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: "HubSpot consulting", url: `${BASE}/hubspot-consulting` },
            },
            {
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: "Integration & automation services", url: `${BASE}/integrations` },
            },
          ],
        },
        // Agent-readiness scanners look for a reachable contact route and a
        // real postal address before they treat a site as a verifiable business.
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "sales",
            email: contactEmail,
            ...(contactPhone ? { telephone: contactPhone } : {}),
            url: `${BASE}/contact-us`,
            areaServed,
            availableLanguage: "English",
          },
        ],
        ...(headOffice?.address
          ? {
              address: {
                "@type": "PostalAddress",
                streetAddress: headOffice.address,
                ...(headOffice.city
                  ? { addressLocality: headOffice.city.split(",")[0].trim() }
                  : {}),
                ...(addressParts.length > 1
                  ? { addressCountry: addressParts[addressParts.length - 1] }
                  : {}),
              },
            }
          : {}),
        ...(socials.length ? { sameAs: socials } : {}),
        // Every partnership in the Partners registry, so the organisation is not
        // described as a monday.com partner only (monday 2932033365).
        ...(partnerMemberships.length ? { memberOf: partnerMemberships } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${BASE}/#website`,
        name: "Fruition",
        url: BASE,
        publisher: { "@id": `${BASE}/#organization` },
      },
      // One named Service alongside the OfferCatalog above: the catalog lists
      // what we sell, this gives the flagship practice its own typed node with
      // a provider link and the markets it is actually delivered in.
      {
        "@type": "Service",
        "@id": `${BASE}/#service-monday-consulting`,
        name: "monday.com consulting and implementation",
        serviceType: "monday.com consulting and implementation",
        url: `${BASE}/monday-partner-australia`,
        description:
          "Discovery, solution design, build, data migration, go-live and enablement on monday.com and monday CRM, delivered as fixed-fee phases by a monday.com Platinum Partner.",
        provider: { "@id": `${BASE}/#organization` },
        areaServed,
      },
    ],
  }

  return (
    <html
      lang="en"
      suppressHydrationWarning
      // Site Settings > "Blue CTA buttons" (src/styles/ctaBlue.css).
      data-cta={siteSettings?.blueCtaButtons ? "blue" : undefined}
      // Site Settings > "Blue mode" (html[data-palette="blue"] in globals.css).
      data-palette={siteSettings?.blueMode ? "blue" : undefined}
    >
      <head>
        <link rel="preconnect" href="https://cdn.sanity.io" />
        <link rel="dns-prefetch" href="https://cdn.sanity.io" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        {UMAMI_WEBSITE_ID ? (
          <>
            <script dangerouslySetInnerHTML={{ __html: UMAMI_BEFORE_SEND }} />
            {/* lazyOnload, not afterInteractive: afterInteractive makes Next
                emit a high-priority <link rel="preload"> for it in <head>, so
                a third-party connection and download competed with the
                stylesheet for first paint on mobile. It still records the
                pageview, just after the load event. */}
            <Script
              id="umami-loader"
              strategy="lazyOnload"
              src={UMAMI_SCRIPT_URL}
              data-website-id={UMAMI_WEBSITE_ID}
              data-domains="www.fruitionservices.io,fruitionservices.io"
              data-before-send="umamiBeforeSend"
            />
          </>
        ) : null}
        <script dangerouslySetInnerHTML={{ __html: DEFERRED_ANALYTICS }} />
        {/* Per-region ProfessionalService JSON-LD. Renders only on the six
            /monday-partner-* routes; null everywhere else. It lives here
            because <head> is unreachable from a page in the App Router — see
            the component for the mechanics. */}
        <RegionLocalBusinessSchema />
      </head>
      <body className={`${poppins.variable} ${jetbrainsMono.variable} antialiased`}>
        <CtaClickTracker />
        <BookingEventTracker />
        <InPageBookingLinks />
        <EditModeLoader />
        {/* Site-wide display currency: client-only, so pages stay static. */}
        <CurrencyRuntime />
        {/* GTM's no-JS fallback. It records the pageview only; none of the
            container's tags run without JavaScript. */}
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <NavigationProgress />
          <OfficeStrapProvider value={officeStrap(siteSettings?.offices)}>
          <CallOfficesProvider value={siteSettings?.offices ?? []}>
          <SiteCopyProvider copy={siteCopy}>
          <PartnerBadgesProvider badges={partnerBadgeMap(partners)}>
            <SiteFrame
              // A fragment, not a wrapper div: the header is position:sticky and
              // would otherwise stick only inside a box as tall as itself.
              header={
                <>
                  <AwardBanner copy={siteCopy} href={siteSettings?.announcementHref} />
                  <Navbar siteSettings={siteSettings} />
                </>
              }
              footer={<Footer key="site-footer" siteSettings={siteSettings} />}
              cookie={<CookieNotice key="site-cookie" />}
              stickyCtaHeading={siteSettings?.stickyCtaHeading || undefined}
              stickyCtaDefaults={{
                label: siteSettings?.stickyCtaLabel || "Explore Your Options",
                mobileLabel: siteSettings?.stickyCtaMobileLabel || undefined,
                href: bookingHref(
                  siteSettings?.stickyCtaUrl || siteSettings?.calendlyLink,
                ),
              }}
            >
              {children}
            </SiteFrame>
          </PartnerBadgesProvider>
          </SiteCopyProvider>
          </CallOfficesProvider>
          </OfficeStrapProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
