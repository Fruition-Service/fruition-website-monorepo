"use client"

import { useEffect } from "react"
import { exposeSiteTest, isSiteTestVariant } from "./siteTests"
import { useExperimentVariant } from "./useExperimentVariant"

/**
 * One of the siteTests.ts flags on a component: returns true when this visitor
 * is in the `test` arm (false for control, no variant, or before the flags
 * load, so the server render and first paint are always control), and records
 * the exposure in both arms once `watch` (a CSS selector for the changed
 * element) is half on screen. Pass `watch: null` to skip exposure, e.g. on a
 * page the test does not run on.
 *
 * Same shape as HomeHeroCta's observer; it re-runs when the arm changes so a
 * re-rendered element is still found.
 */
export function useSiteTest(flag: string, watch: string | null): boolean {
  const variant = useExperimentVariant(flag, isSiteTestVariant)
  const isTest = variant === "test"

  useEffect(() => {
    if (!watch || typeof IntersectionObserver === "undefined") return
    const els = document.querySelectorAll(watch)
    if (!els.length) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          exposeSiteTest(flag)
          observer.disconnect()
        }
      },
      { threshold: 0.5 },
    )
    els.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [flag, watch, isTest])

  return isTest
}
