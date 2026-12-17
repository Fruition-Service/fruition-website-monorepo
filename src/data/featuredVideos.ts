// Fruition's own YouTube videos that pages feature outside Sanity: the region
// pages' four-video section and the Star Aviation case study on the ad
// landing pages and the home page A/B test. Upload dates for the VideoObject
// markup come from src/lib/videoCatalog.generated.ts; these ids are listed in
// EXTRA_IDS in scripts/sync-video-catalog.mjs so the catalog keeps them.

export interface FeaturedVideo {
  /** YouTube video id. */
  id: string
  /** Title as published on YouTube (oEmbed). */
  title: string
  /** Short label for the thumbnail list. */
  label: string
  kind: "Case study" | "Guide" | "Tutorial"
  /** YouTube still used as the ad landing page poster (i.ytimg.com/vi/<id>/<poster>.jpg); default maxresdefault. */
  poster?: "maxresdefault" | "maxres1" | "maxres2" | "maxres3"
}

export const STAR_AVIATION_VIDEO: FeaturedVideo = {
  id: "7vtrtlfC1Zg",
  title: "monday CRM Success Story - Star Aviation",
  label: "Star Aviation: monday CRM success story",
  kind: "Case study",
  // The frame with the Star Aviation executive in glasses (Edward, 17 Dec 2026).
  poster: "maxres3",
}

export const OFFICE_FURNITURE_VIDEO: FeaturedVideo = {
  id: "gA0DrLjNiDM",
  title: "monday.com Platinum Partner - Case Study with Office Furniture Company",
  label: "Office furniture company case study",
  kind: "Case study",
}

/** The region pages' video section: first one is featured, the rest are thumbnails. */
export const REGION_VIDEOS: FeaturedVideo[] = [
  STAR_AVIATION_VIDEO,
  OFFICE_FURNITURE_VIDEO,
  {
    id: "S941heCDsWw",
    title: "Which monday.com product do you need?: CRM vs Work Management vs Service vs Dev",
    label: "Which monday.com product do you need?",
    kind: "Guide",
  },
  {
    id: "qfU-lauww6E",
    title: "How We Save 2-3 Hours/Day with AI-Powered Meeting Follow-Ups (Make.com + n8n Tutorial)",
    label: "AI meeting follow-ups with Make and n8n",
    kind: "Tutorial",
  },
]
