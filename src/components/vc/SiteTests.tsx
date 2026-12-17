"use client"

import { useEffect, type ComponentProps, type ReactNode } from "react"
import { vercelStegaClean } from "@vercel/stega"
import LeadForm from "@/components/sections/LeadForm"
import { useSiteTest } from "@/lib/experiments/useSiteTest"
import { CONTACT_FORM_BUTTON_FLAG, CONTACT_FORM_TEST_LABEL, HOME_PROOF_LINE_FLAG } from "@/lib/experiments/siteTests"

/**
 * Small client pieces for the siteTests.ts flags that are not a plain button
 * label (those use ExpCta). Each renders control on the server and on first
 * paint, then switches to the `test` arm once the flags load.
 */

/**
 * Renders `control` or `test` with no wrapper element. Used to move a section
 * (home-faq-position): the page renders the section in both slots and this
 * keeps exactly one of them. `watch` is the element whose visibility records
 * the exposure.
 */
export function SiteTestSwap({ flag, watch, control = null, test = null }: { flag: string; watch: string | null; control?: ReactNode; test?: ReactNode }) {
  const isTest = useSiteTest(flag, watch)
  return <>{isTest ? test : control}</>
}

/**
 * For a test that is pure CSS (pricing-feature-tier): sets
 * `data-exp-<flag>="test"` on <html> in the test arm and removes it when the
 * page unmounts, so the stylesheet can restyle the page without new markup.
 */
export function SiteTestAttr({ flag, watch }: { flag: string; watch: string }) {
  const isTest = useSiteTest(flag, watch)
  useEffect(() => {
    if (!isTest) return
    const root = document.documentElement
    root.setAttribute(`data-exp-${flag}`, "test")
    return () => root.removeAttribute(`data-exp-${flag}`)
  }, [flag, isTest])
  return null
}

/**
 * home-proof-line: in the test arm, the hero's own trust line (the Sanity
 * `trustLabel` the logo marquee already shows, so no new figure) repeated as a
 * small line under the hero buttons. Control renders nothing; the exposure
 * watches the button row, where the line would appear.
 */
export function HomeProofLine({ text }: { text?: string }) {
  const plain = vercelStegaClean(text ?? "").trim()
  const isTest = useSiteTest(HOME_PROOF_LINE_FLAG, plain ? '[data-sec="hero"] .ctas' : null)
  if (!isTest || !plain) return null
  return <p className="label hero-proof">{plain}</p>
}

/** contact-form-button: the /contact-us hero form with its submit label under test. */
export function ExpLeadForm(props: ComponentProps<typeof LeadForm>) {
  const isTest = useSiteTest(CONTACT_FORM_BUTTON_FLAG, '[data-sec="hero"] form button[type="submit"]')
  return <LeadForm {...props} submitLabel={isTest ? CONTACT_FORM_TEST_LABEL : props.submitLabel} />
}
