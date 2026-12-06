import { describe, expect, it, vi } from "vitest"

vi.mock("./blogOgManifest.json", () => ({ default: { "a-post": "e602ec49" } }))

import { blogOgImage } from "./blogOg"

const cover = (hash: string) => ({ _type: "image", asset: { _ref: `image-${hash}-1555x890-jpg` } })

describe("blogOgImage", () => {
  it("returns the static preview when the cover is the one it was made from", () => {
    expect(blogOgImage("a-post", cover("e602ec4938cd9ee62cc6eab3b5156dae3b7cfca3"))).toMatch(/\/og\/blog\/a-post\.jpg$/)
  })

  it("is undefined for a post with no preview yet", () => {
    expect(blogOgImage("new-post", cover("e602ec4938cd9ee62cc6eab3b5156dae3b7cfca3"))).toBeUndefined()
  })

  it("is undefined once the cover was changed in Sanity", () => {
    expect(blogOgImage("a-post", cover("ffffffff38cd9ee62cc6eab3b5156dae3b7cfca3"))).toBeUndefined()
  })

  it("is undefined without a cover", () => {
    expect(blogOgImage("a-post", null)).toBeUndefined()
    expect(blogOgImage("a-post", {})).toBeUndefined()
  })
})
