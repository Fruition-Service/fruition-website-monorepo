"use client"

import { vercelStegaClean } from "@vercel/stega"
import { Btn } from "./primitives"
import type { VcCtaData } from "./types"
import { useSiteTest } from "@/lib/experiments/useSiteTest"

/**
 * A Version C button under one of the siteTests.ts label tests: HomeHeroCta's
 * pattern for any flag. Control renders the Sanity label untouched (stega
 * marker and all, so click-to-edit keeps working); the `test` arm swaps in
 * `label` on the client. Same href, style and arrow in both arms.
 *
 * `data-exp` marks the button for the exposure observer. A page can carry the
 * same test twice (hero and closing on /customer-testimonials); the first one
 * to come into view records the exposure, which fires once per page load.
 * `data-cta-variant` and `data-cta-label` let the delegated tracker record the
 * click as `cta_click` with the plain label.
 */
export default function ExpCta({ cta, flag, label }: { cta: VcCtaData; flag: string; label: string }) {
  const swapped = useSiteTest(flag, `[data-exp="${flag}"]`)
  const shown = swapped ? { ...cta, label } : cta
  const plainLabel = swapped ? label : vercelStegaClean(cta.label ?? "").trim()
  return (
    <Btn
      cta={shown}
      attrs={{ "data-cta-variant": vercelStegaClean(cta.style ?? "primary"), "data-cta-label": plainLabel, "data-exp": flag }}
    />
  )
}
