"use client"

import { useEffect, type ReactNode } from "react"
import { useExperimentVariant } from "@/lib/experiments/useExperimentVariant"
import {
  HOME_CASE_VIDEO_FLAG,
  HOME_CASE_VIDEO_MARK,
  exposeHomeCaseVideo,
  isHomeCaseVideoVariant,
} from "@/lib/experiments/homeCaseVideo"

/**
 * The slot under the home hero for the `home-case-video` A/B test (see
 * lib/experiments/homeCaseVideo.ts). The video section comes in as children,
 * rendered on the server, and shows only in the `video` arm. Control (and any
 * visitor without a variant) gets an empty marker, so the page is unchanged.
 */
export default function HomeCaseVideoGate({ children }: { children: ReactNode }) {
  const variant = useExperimentVariant(HOME_CASE_VIDEO_FLAG, isHomeCaseVideoVariant)

  // Exposure: once the slot is on screen, in both arms.
  useEffect(() => {
    const el = document.querySelector(`[data-exp="${HOME_CASE_VIDEO_MARK}"]`)
    if (!el || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        exposeHomeCaseVideo()
        observer.disconnect()
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [variant])

  return (
    <div data-exp={HOME_CASE_VIDEO_MARK} className={variant === "video" ? undefined : "h-px"}>
      {variant === "video" ? children : null}
    </div>
  )
}
