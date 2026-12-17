"use client"

import { useState } from "react"
import VcVideoPlayer from "./VcVideoPlayer"
import type { FeaturedVideo } from "@/data/featuredVideos"

/**
 * The region pages' video frame with the other videos as thumbnails under it.
 * Picking a thumbnail swaps the featured poster; nothing plays until the
 * visitor presses play (VcVideoPlayer is a click-to-load facade).
 */
export default function VcVideoPicker({ videos }: { videos: FeaturedVideo[] }) {
  const [active, setActive] = useState(0)
  const current = videos[active]
  if (!current) return null
  return (
    <div className="flex flex-col gap-4">
      <VcVideoPlayer key={current.id} id={current.id} alt={current.title} />
      <ul className="grid grid-cols-3 gap-3" aria-label="More videos">
        {videos.map((v, i) =>
          i === active ? null : (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => setActive(i)}
                className="group flex min-h-11 w-full flex-col gap-2 text-left"
                aria-label={`Show ${v.title}`}
              >
                <span className="relative block aspect-video w-full overflow-hidden rounded-[10px] border border-lilac bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-opacity group-hover:opacity-85"
                  />
                </span>
                <span className="label">{v.kind}</span>
                <span className="line-clamp-2 text-[13px] leading-snug text-foreground md:text-sm">{v.label}</span>
              </button>
            </li>
          ),
        )}
      </ul>
    </div>
  )
}
