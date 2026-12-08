"use client"

import { useEffect } from "react"
import { vercelStegaClean } from "@vercel/stega"
import { Btn } from "./primitives"
import type { VcCtaData } from "./types"
import { useExperimentVariant } from "@/lib/experiments/useExperimentVariant"
import {
  HOME_HERO_CTA_FLAG,
  HOME_HERO_CTA_MARK,
  HOME_HERO_CTA_THIRTY_LABEL,
  exposeHomeHeroCta,
  isHomeHeroCtaVariant,
} from "@/lib/experiments/homeHeroCta"

/**
 * The home hero's primary button, under the `home-hero-cta` A/B test (see
 * lib/experiments/homeHeroCta.ts). Control renders the Sanity label untouched,
 * stega marker and all, so click-to-edit keeps working; the variant swaps in
 * the text on the client.
 *
 * `data-cta-variant` makes the site's delegated tracker record the click as a
 * `cta_click` (the Version C buttons are not tracked otherwise) and
 * `data-cta-label` gives it the plain label rather than the roll animation's
 * doubled text. The button carries the same attributes in both arms.
 */
export default function HomeHeroCta({ cta }: { cta: VcCtaData }) {
  const variant = useExperimentVariant(HOME_HERO_CTA_FLAG, isHomeHeroCtaVariant)
  const swapped = variant === "thirty"
  const shown = swapped ? { ...cta, label: HOME_HERO_CTA_THIRTY_LABEL } : cta
  const plainLabel = swapped ? HOME_HERO_CTA_THIRTY_LABEL : vercelStegaClean(cta.label ?? "").trim()

  // Exposure: once the button is half on screen, in both arms.
  useEffect(() => {
    const el = document.querySelector(`[data-exp="${HOME_HERO_CTA_MARK}"]`)
    if (!el || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          exposeHomeHeroCta()
          observer.disconnect()
        }
      },
      { threshold: 0.5 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <Btn
      cta={shown}
      attrs={{ "data-cta-variant": vercelStegaClean(cta.style ?? "primary"), "data-cta-label": plainLabel, "data-exp": HOME_HERO_CTA_MARK }}
    />
  )
}
