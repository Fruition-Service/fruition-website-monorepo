import { describe, expect, it } from "vitest"
import { stripTeamSpamParams } from "./middleware"

const u = (s: string) => new URL("https://www.fruitionservices.io" + s)

describe("stripTeamSpamParams", () => {
  it("leaves the bare path alone", () => {
    expect(stripTeamSpamParams(u("/fruition-team"))).toBeNull()
  })
  it("strips spam parameters", () => {
    expect(stripTeamSpamParams(u("/fruition-team?q=slot-gacor"))?.search).toBe("")
    expect(stripTeamSpamParams(u("/fruition-team?winning303"))?.search).toBe("")
  })
  it("keeps tracking parameters", () => {
    expect(stripTeamSpamParams(u("/fruition-team?utm_source=x&gclid=1"))).toBeNull()
    expect(stripTeamSpamParams(u("/fruition-team?utm_source=x&slot=1"))?.search).toBe("?utm_source=x")
  })
  it("ignores other pages", () => {
    expect(stripTeamSpamParams(u("/about-us?q=1"))).toBeNull()
  })
})
