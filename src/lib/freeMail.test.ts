import { describe, expect, it } from "vitest"
import { isFreeMail } from "./freeMail"

describe("isFreeMail", () => {
  it("flags personal mailbox domains, case and spaces ignored", () => {
    for (const e of ["a@gmail.com", "B@Outlook.com ", "c@hotmail.co.uk", "d@yahoo.com", "e@icloud.com", "f@bigpond.com", "g@mail.ru", "h@hotmail.fr", "i@yahoo.co.jp", "j@outlook.de", "k@qq.com", "l@163.com", "m@proton.me"]) {
      expect(isFreeMail(e)).toBe(true)
    }
  })

  it("passes company domains, including subdomains of nothing free", () => {
    for (const e of ["a@acme.com.au", "b@fruitionservices.io", "c@gmail.acme.com", "d@livewire.com", "e@yahoo-partners.com", "not-an-email"]) {
      expect(isFreeMail(e)).toBe(false)
    }
  })
})
