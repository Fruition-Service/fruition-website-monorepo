import { Fragment } from "react"
import type { Metadata } from "next"
import { vercelStegaClean } from "@vercel/stega"
import { notFound } from "next/navigation"
import { buildOgMetadata } from "@/lib/metadata"
import { getVcPage, getVcShared } from "@/sanity/vcQueries"
import type { VcPageData, VcSection, VcSharedData } from "./types"
import { PAGE_PRICE_BASE } from "@/lib/currency/pageBase"
import {
  VcAudit,
  VcCards,
  VcCases,
  VcClosing,
  VcHero,
  VcLogos,
  VcProducts,
  VcProof,
  VcSteps,
} from "./sections/basic"
import { VcFaq, VcPractitioners, VcUseCases } from "./sections/rich"
import { VcInsights, VcMarkup, VcQuizSection, VcAskDemoSection, VcCatalogue, VcFacts, VcIndustryGrid, VcLinkCards, VcPriceCards, VcServices } from "./sections/core"
import VcBooking from "./sections/VcBooking"
import HomeCaseVideoGate from "./HomeCaseVideoGate"
import { REGION_VIDEOS, STAR_AVIATION_VIDEO } from "@/data/featuredVideos"
import type { VcVideoData } from "./types"
import { SiteTestAttr, SiteTestSwap } from "./SiteTests"
import { HOME_FAQ_POSITION_FLAG, PRICING_FEATURE_TIER_FLAG, vcCtaTest } from "@/lib/experiments/siteTests"
import { VcDeepDive } from "./sections/deepDive"
import { VcSolutionFinderSection } from "./sections/finder"
import { VcBlogList, VcFaqHub, VcStories, VcFormEmbed, VcRemote, VcChannels, VcLeadership, VcOffices, VcTeamTabs, VcAnswer, VcCoverage, VcStatsRow, VcTeam, VcDirectory, VcFix, VcIndustryTabs, VcPartnerStatus, VcTable, VcTextPair, VcToolkit, VcTrack, VcVideo } from "./sections/more"

/**
 * Renders a Version C page (vcPage document) section by section.
 *
 * The route file owns the URL, imports the page's own stylesheet
 * (src/styles/vc/pages/<slug>.css: the Version C base plus that page's own
 * rules, one file so their order is fixed) and passes the slug, so the root element
 * carries `vc vc-p-<slug>` and the page renders exactly like its approved
 * mock-up. Every string is Sanity copy, so the whole page is click-to-edit on
 * editing.fruitionservices.io.
 *
 * Most sections are the page group's shared template; a section with
 * pageSpecific: true exists on that page only and renders with
 * data-page-specific. See docs/version-c.md "Page-specific sections".
 */
function Section({ s, shared, path }: { s: VcSection; shared: VcSharedData | null; path: string }) {
  switch (s._type) {
    case "vcHero": return <VcHero s={s} homeExperiment={path === "/"} ctaTest={vcCtaTest(path, "hero")} formTest={path === "/contact-us" && !!s.form} />
    case "vcLogos": return <VcLogos s={s} />
    case "vcSteps": return <VcSteps s={s} />
    case "vcCases": return <VcCases s={s} />
    case "vcAudit": return <VcAudit s={s} ctaTest={vcCtaTest(path, "audit")} />
    case "vcCards": return <VcCards s={s} />
    case "vcProducts": return <VcProducts s={s} />
    case "vcUseCases": return <VcUseCases s={s} />
    case "vcProof": return <VcProof s={s} />
    case "vcPractitioners": return <VcPractitioners s={s} shared={shared} />
    case "vcBooking": return <VcBooking s={s} email={shared?.bookingEmail} headingTest={path === "/"} />
    case "vcFaq": return <VcFaq s={s} />
    case "vcClosing": return <VcClosing s={s} ctaTest={vcCtaTest(path, "closing")} />
    case "vcVideo": return <VcVideo s={s} videos={path.startsWith("/monday-partner-") ? REGION_VIDEOS : undefined} />
    case "vcTextPair": return <VcTextPair s={s} />
    case "vcFix": return <VcFix s={s} />
    case "vcIndustryTabs": return <VcIndustryTabs s={s} />
    case "vcTrack": return <VcTrack s={s} />
    case "vcTable": return <VcTable s={s} />
    case "vcPartnerStatus": return <VcPartnerStatus s={s} />
    case "vcDirectory": return <VcDirectory s={s} />
    case "vcToolkit": return <VcToolkit s={s} />
    case "vcStatsRow": return <VcStatsRow s={s} />
    case "vcTeam": return <VcTeam s={s} />
    case "vcAnswer": return <VcAnswer s={s} />
    case "vcCoverage": return <VcCoverage s={s} />
    case "vcLeadership": return <VcLeadership s={s} />
    case "vcOffices": return <VcOffices s={s} shared={shared} />
    case "vcTeamTabs": return <VcTeamTabs s={s} />
    case "vcChannels": return <VcChannels s={s} />
    case "vcRemote": return <VcRemote s={s} />
    case "vcFormEmbed": return <VcFormEmbed s={s} />
    case "vcStories": return <VcStories s={s} />
    case "vcBlogList": return <VcBlogList s={s} />
    case "vcFaqHub": return <VcFaqHub s={s} />
    case "vcPriceCards": return <VcPriceCards s={s} />
    case "vcLinkCards": return <VcLinkCards s={s} />
    case "vcServices": return <VcServices s={s} />
    case "vcFacts": return <VcFacts s={s} />
    case "vcIndustryGrid": return <VcIndustryGrid s={s} />
    case "vcCatalogue": return <VcCatalogue s={s} />
    case "vcAskDemo": return <VcAskDemoSection s={s} />
    case "vcQuiz": return <VcQuizSection s={s} />
    case "vcMarkup": return <VcMarkup s={s} />
    case "vcInsights": return <VcInsights s={s} />
    case "vcDeepDive": return <VcDeepDive s={s} />
    case "vcSolutionFinder": return <VcSolutionFinderSection s={s} />
    default: return null
  }
}

/** The `home-case-video` A/B test's section (lib/experiments/homeCaseVideo.ts). */
const HOME_CASE_VIDEO: VcVideoData = {
  _type: "vcVideo",
  _key: "home-case-video",
  badge: "Case study",
  heading: "How Star Aviation runs sales on *monday CRM*",
  paragraphs: [{ _key: "p1", style: "lead", text: "Star Aviation shares how monday CRM changed the way their team sells." }],
  youtubeId: STAR_AVIATION_VIDEO.id,
}

export async function VcPage({ path, slug, page: given }: { path: string; slug: string; page?: VcPageData | null }) {
  const [page, shared] = await Promise.all([given ?? getVcPage(path), getVcShared()])
  if (!page) notFound()
  const sections = page.sections ?? []
  // home-faq-position (siteTests.ts): the FAQ renders in both places, and the
  // test keeps exactly one: its own slot in control, just before #book in test.
  // The exposure watches whichever heading comes first in the page.
  const faq = path === "/" && sections.some((x) => x._type === "vcBooking") ? sections.find((x) => x._type === "vcFaq") : undefined
  const faqWatch = '[data-sec="faq"] h2, [data-sec="book"] h2'
  return (
    <div className={`vc vc-p-${slug}`} data-price-base={PAGE_PRICE_BASE[path]}>
      {path === "/implementation-packages" && <SiteTestAttr flag={PRICING_FEATURE_TIER_FLAG} watch="#packages .pk" />}
      {sections.map((s) => {
        const node = <Section s={s} shared={shared} path={path} />
        if (faq && s === faq) {
          return <SiteTestSwap key={s._key} flag={HOME_FAQ_POSITION_FLAG} watch={faqWatch} control={node} />
        }
        if (faq && s._type === "vcBooking") {
          return (
            <Fragment key={s._key}>
              <SiteTestSwap flag={HOME_FAQ_POSITION_FLAG} watch={faqWatch} test={<Section s={faq} shared={shared} path={path} />} />
              {node}
            </Fragment>
          )
        }
        return (
          <Fragment key={s._key}>
            {node}
            {path === "/" && s._type === "vcHero" && (
              <HomeCaseVideoGate>
                <VcVideo s={HOME_CASE_VIDEO} />
              </HomeCaseVideoGate>
            )}
          </Fragment>
        )
      })}
    </div>
  )
}

/** Page metadata from the vcPage document, with the route's own fallbacks. */
export async function vcMetadata(
  path: string,
  fallback: {
    title?: string | null
    description?: string | null
    locale?: string
    /** hreflang alternates, e.g. locationHreflangAlternates() on the regional partner pages. */
    languages?: NonNullable<Metadata["alternates"]>["languages"]
  } = {},
): Promise<Metadata> {
  const page = await getVcPage(path)
  const title = page?.seoTitle || fallback.title || undefined
  const description = page?.seoDescription || fallback.description || undefined
  return {
    alternates: { canonical: path, ...(fallback.languages ? { languages: fallback.languages } : {}) },
    title,
    description,
    ...buildOgMetadata({
      title: title ? vercelStegaClean(title) : title,
      description: description ? vercelStegaClean(description) : description,
      path,
      ogImageSource: page?.ogImage?.asset ? page.ogImage : undefined,
      locale: fallback.locale,
    }),
  }
}
