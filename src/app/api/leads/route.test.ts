import { beforeEach, describe, expect, it, vi } from "vitest"

const { pushToMonday, notifySlack } = vi.hoisted(() => ({
  pushToMonday: vi.fn(async (_lead: unknown) => "123"),
  notifySlack: vi.fn(async (_lead: unknown) => true),
}))
vi.mock("@/lib/leadNotify", () => ({ pushToMonday, notifySlack }))

const { POST } = await import("./route")

function post(body: object) {
  return POST(new Request("https://x.test/api/leads", { method: "POST", body: JSON.stringify(body) }))
}

describe("POST /api/leads work-email rule", () => {
  beforeEach(() => {
    pushToMonday.mockClear()
    notifySlack.mockClear()
  })

  it("rejects free mailboxes from ad landing pages before any sink runs", async () => {
    const res = await post({ name: "A", email: "a@gmail.com", source: "adwords-lp-uk-monday-partner" })
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ ok: false, error: "Please use your work email address." })
    expect(pushToMonday).not.toHaveBeenCalled()
    expect(notifySlack).not.toHaveBeenCalled()
  })

  it("accepts work email from ad landing pages", async () => {
    const res = await post({ name: "A", email: "a@acme.co.uk", company: "acme.co.uk", source: "adwords-lp-uk-monday-partner" })
    expect(res.status).toBe(200)
    expect(pushToMonday).toHaveBeenCalledWith(expect.objectContaining({ company: "acme.co.uk" }))
  })

  it("rejects free mailboxes from the contact form too", async () => {
    const res = await post({ name: "A", email: "a@gmail.com", source: "contact-us" })
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ ok: false, error: "Please use your work email address." })
    expect(pushToMonday).not.toHaveBeenCalled()
  })

  it("leaves the readiness quiz open to personal email", async () => {
    const res = await post({ name: "A", email: "a@gmail.com", source: "ai-readiness-blueprint" })
    expect(res.status).toBe(200)
  })
})
