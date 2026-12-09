import { describe, expect, it } from "vitest"
import { portableTextToMarkdown } from "@/lib/portableTextToMarkdown"
import { bodyToPortableText } from "@/lib/sanityWriteClient"

/**
 * Restored Wix tables keep a cell's paragraphs and bullets as `\n`-separated
 * lines. The portal editor works in GFM, where a row is one line, so the
 * break travels as `<br>` and must come back as `\n` on republish.
 */
describe("table cell line breaks survive the portal round trip", () => {
  const body = [
    {
      _type: "table",
      _key: "t1",
      rows: [
        { _type: "tableRow", _key: "r1", cells: ["", "Asana", "monday"] },
        { _type: "tableRow", _key: "r2", cells: ["Workflow", "- Form builder\n- Templates", "Pros.\nCons."] },
      ],
    },
  ]

  it("writes line breaks as <br> in the markdown row", () => {
    const md = portableTextToMarkdown(body)
    expect(md).toContain("- Form builder<br>- Templates")
    expect(md).not.toMatch(/Form builder\n/)
  })

  it("reads <br> back into \\n cell lines", () => {
    const blocks = bodyToPortableText(portableTextToMarkdown(body))
    const table = blocks.find((b) => b._type === "table") as { rows: { cells: string[] }[] } | undefined
    expect(table?.rows[1].cells).toEqual(["Workflow", "- Form builder\n- Templates", "Pros.\nCons."])
  })
})
