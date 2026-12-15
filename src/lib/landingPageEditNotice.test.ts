import { describe, expect, it } from "vitest"
import { withEditNotice } from "./landingPageEditNotice"

describe("withEditNotice", () => {
  it("adds the edit-mode notice script once, before </body>", () => {
    const out = withEditNotice("<html><body><p>x</p></body></html>")
    expect(out).toMatch(/fruition_edit=1[\s\S]*Not editable here[\s\S]*<\/script>\n<\/body>/)
    expect(out.match(/Not editable here/g)).toHaveLength(1)
  })
})
