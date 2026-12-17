import { describe, expect, it } from "vitest"
import { isFreeMail } from "./freeMail"

describe("isFreeMail", () => {
  it("flags personal mailbox domains, case and spaces ignored", () => {
    for (const e of ["a@gmail.com", "B@Outlook.com ", "c@hotmail.co.uk", "d@yahoo.com", "e@icloud.com", "f@bigpond.com"]) {
      expect(isFreeMail(e)).toBe(true)
    }
  })

  it("passes company domains, including subdomains of nothing free", () => {
    for (const e of ["a@acme.com.au", "b@fruitionservices.io", "c@gmail.acme.com", "not-an-email"]) {
      expect(isFreeMail(e)).toBe(false)
    }
  })
})
