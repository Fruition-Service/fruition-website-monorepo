"use client"

import { usePathname } from "next/navigation"
import { vercelStegaClean } from "@vercel/stega"
import { bookingHrefForPath } from "@/lib/bookingLink"
import { useSiteTest } from "@/lib/experiments/useSiteTest"
import { FOOTER_CTA_LABEL_FLAG, FOOTER_CTA_TEST_LABEL } from "@/lib/experiments/siteTests"

/**
 * The footer's booking CTA.
 *
 * Client-side because the destination depends on the page: the six
 * /monday-partner-* location pages render the booking form in the page itself,
 * so there the link is that page's own URL plus #book. Everywhere else it
 * stays the cross-page /contact-us#book. See `lib/bookingLink.ts`.
 *
 * Same tab on purpose: InPageBookingLinks only scrolls for links without a
 * `target`. `data-cta-variant` makes the click a tracked `cta_click`
 * (src/lib/ctaTracking.ts), as it was when this was a CtaButton. Styled by
 * `.vcf .btn` in src/styles/vc/chrome.css.
 *
 * The label is under the `footer-cta-label` A/B test (lib/experiments/siteTests.ts):
 * control is the Site Settings label, the test arm swaps it on the client.
 */
export default function FooterBookingCta({
  url,
  label,
}: {
  /** Booking URL already resolved by `bookingHref`. */
  url: string
  label: string
}) {
  const pathname = usePathname()
  const isTest = useSiteTest(FOOTER_CTA_LABEL_FLAG, `[data-exp="${FOOTER_CTA_LABEL_FLAG}"]`)
  const shown = isTest ? FOOTER_CTA_TEST_LABEL : label

  return (
    <a
      href={bookingHrefForPath(url, pathname)}
      data-cta-variant="primary"
      data-cta-label={vercelStegaClean(shown).trim()}
      data-exp={FOOTER_CTA_LABEL_FLAG}
      className="btn inverse sm"
    >
      <span className="roll">
        <span>{shown}</span>
        <span aria-hidden>{vercelStegaClean(shown)}</span>
      </span>
    </a>
  )
}
