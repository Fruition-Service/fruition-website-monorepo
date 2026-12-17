/**
 * The second batch of site A/B tests (started 2026-12). Each one is a PostHog
 * multivariate flag with two arms, 50/50:
 *
 *   control  the page exactly as it is today.
 *   test     one change, listed below.
 *
 * They share the plumbing in clientFlag.ts (read, expose, `?fr_exp=` QA
 * override) and the hook in useSiteTest.ts. Exposure is recorded in both arms
 * the first time the changed element is half on screen, so `$feature_flag_called`
 * only counts visitors who could have seen the difference. Primary metric for
 * every test: `cta_click` on the changed button (the delegated tracker already
 * records `a.btn`, `a[data-cta-variant]` and `#book` links), then booking
 * submissions (`booking_*` events) as the secondary.
 *
 * Copy rules: every line here is true of the business today, names no number
 * the site does not already show, and says nothing against monday.com or any
 * partner. No em or en dashes.
 *
 *   nav-cta-label        nav button, every page: "Book a Time" -> "Book a call".
 *   footer-cta-label     footer button, every page: "Book a Meeting" -> "Talk to our team".
 *   home-book-heading    home #book heading -> "Book a free 30-minute call with a consultant."
 *   home-closing-cta     home closing band, first button -> "Pick a time that suits you".
 *   home-audit-cta       home audit band button -> "Get my free system audit".
 *   home-proof-line      home hero: the trust line repeated under the buttons.
 *   home-faq-position    home: the FAQ moves up to sit just before #book.
 *   pricing-feature-tier /implementation-packages: the dark "featured" card moves
 *                        from Lock-Step to Training & Optimisation.
 *   pricing-audit-cta    /implementation-packages audit button -> "Book a free package audit".
 *   licence-hero-cta     /licence-procurement hero, first button -> "Review my licence spend".
 *   contact-form-button  /contact-us form submit -> "Get a reply in one business day".
 *   stories-cta          /customer-testimonials hero and closing, first button
 *                        -> "Talk to us about your project".
 *   industry-hero-cta    the monday-for-* industry pages, hero first button
 *                        -> "Book a free 30-minute call".
 *   region-hero-cta      the monday-partner-* region pages, hero first button
 *                        -> "Talk to a local consultant".
 *   blog-audit-cta       blog post audit band button (mid-article on long posts, else
 *                        at the end of the column) -> "Get my free system audit".
 */
import { exposeClientVariant } from "./clientFlag"

export type SiteTestVariant = "control" | "test"

export function isSiteTestVariant(value: unknown): value is SiteTestVariant {
  return value === "control" || value === "test"
}

export const NAV_CTA_LABEL_FLAG = "nav-cta-label"
export const NAV_CTA_TEST_LABEL = "Book a call"

export const FOOTER_CTA_LABEL_FLAG = "footer-cta-label"
export const FOOTER_CTA_TEST_LABEL = "Talk to our team"

export const HOME_BOOK_HEADING_FLAG = "home-book-heading"
/** `*...*` is the accent span, as in the Sanity heading. */
export const HOME_BOOK_TEST_HEADING = "Book a free 30-minute call *with a consultant.*"

export const HOME_CLOSING_CTA_FLAG = "home-closing-cta"
export const HOME_AUDIT_CTA_FLAG = "home-audit-cta"
export const HOME_PROOF_LINE_FLAG = "home-proof-line"
export const HOME_FAQ_POSITION_FLAG = "home-faq-position"

export const PRICING_FEATURE_TIER_FLAG = "pricing-feature-tier"
export const PRICING_AUDIT_CTA_FLAG = "pricing-audit-cta"
export const LICENCE_HERO_CTA_FLAG = "licence-hero-cta"

export const CONTACT_FORM_BUTTON_FLAG = "contact-form-button"
export const CONTACT_FORM_TEST_LABEL = "Get a reply in one business day"

export const STORIES_CTA_FLAG = "stories-cta"
export const INDUSTRY_HERO_CTA_FLAG = "industry-hero-cta"
export const REGION_HERO_CTA_FLAG = "region-hero-cta"

export const BLOG_AUDIT_CTA_FLAG = "blog-audit-cta"
export const SYSTEM_AUDIT_TEST_LABEL = "Get my free system audit"

/** Every flag in this batch, for the PostHog setup script and the docs. */
export const SITE_TEST_FLAGS = [
  NAV_CTA_LABEL_FLAG,
  FOOTER_CTA_LABEL_FLAG,
  HOME_BOOK_HEADING_FLAG,
  HOME_CLOSING_CTA_FLAG,
  HOME_AUDIT_CTA_FLAG,
  HOME_PROOF_LINE_FLAG,
  HOME_FAQ_POSITION_FLAG,
  PRICING_FEATURE_TIER_FLAG,
  PRICING_AUDIT_CTA_FLAG,
  LICENCE_HERO_CTA_FLAG,
  CONTACT_FORM_BUTTON_FLAG,
  STORIES_CTA_FLAG,
  INDUSTRY_HERO_CTA_FLAG,
  REGION_HERO_CTA_FLAG,
  BLOG_AUDIT_CTA_FLAG,
] as const

/** A button label test placed on a Version C section: the flag and the test label. */
export interface CtaTest {
  flag: string
  label: string
}

/**
 * The button label test, if any, for one Version C section slot on a page.
 * `hero` and `closing` are the section's first button; `audit` is the audit
 * band's single button.
 */
export function vcCtaTest(path: string, slot: "hero" | "closing" | "audit"): CtaTest | undefined {
  if (path === "/") {
    if (slot === "closing") return { flag: HOME_CLOSING_CTA_FLAG, label: "Pick a time that suits you" }
    if (slot === "audit") return { flag: HOME_AUDIT_CTA_FLAG, label: SYSTEM_AUDIT_TEST_LABEL }
    return undefined // the hero has its own test, home-hero-cta
  }
  if (path === "/implementation-packages" && slot === "audit") {
    return { flag: PRICING_AUDIT_CTA_FLAG, label: "Book a free package audit" }
  }
  if (path === "/licence-procurement" && slot === "hero") {
    return { flag: LICENCE_HERO_CTA_FLAG, label: "Review my licence spend" }
  }
  if (path === "/customer-testimonials" && (slot === "hero" || slot === "closing")) {
    return { flag: STORIES_CTA_FLAG, label: "Talk to us about your project" }
  }
  if (slot === "hero" && path.startsWith("/monday-for-")) {
    return { flag: INDUSTRY_HERO_CTA_FLAG, label: "Book a free 30-minute call" }
  }
  if (slot === "hero" && path.startsWith("/monday-partner-")) {
    return { flag: REGION_HERO_CTA_FLAG, label: "Talk to a local consultant" }
  }
  return undefined
}

/** Record the exposure for one of these flags (both arms; skipped under the QA override). */
export function exposeSiteTest(flag: string): void {
  exposeClientVariant(flag, isSiteTestVariant)
}
