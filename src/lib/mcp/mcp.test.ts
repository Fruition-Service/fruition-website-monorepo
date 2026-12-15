// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const submitContact = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/lib/contactSubmit", () => ({ submitContact }));
// Two free slots: one in an hour or so, one a day later. Calendly itself is never called.
const SLOT_A = vi.hoisted(() => new Date(Math.ceil((Date.now() + 2 * 3_600_000) / 1_800_000) * 1_800_000).toISOString());
const SLOT_B = vi.hoisted(() => new Date(Date.parse(SLOT_A) + 86_400_000).toISOString());
const getAvailableSlots = vi.hoisted(() => vi.fn(async () => [SLOT_A, SLOT_B].map((start) => ({ start, url: "https://calendly.com/x" }))));
vi.mock("@/lib/calendlyClient", () => ({ getAvailableSlots }));
const pushSchedulerLead = vi.hoisted(() => vi.fn(async () => "123"));
vi.mock("@/lib/leadNotify", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/leadNotify")>()), pushSchedulerLead }));

import { GET, POST } from "@/app/api/mcp/[[...path]]/route";
import { SITE } from "./data";
import { handleMessage } from "./protocol";
import { callTool, TOOLS } from "./tools";
import { quoteEstimate } from "./calculator";

const at = (path?: string[]) => ({ params: Promise.resolve({ path }) });
const post = (body: string, path?: string[]) => POST(new Request(`${SITE}/api/mcp`, { method: "POST", body }), at(path));
const rpc = (method: string, params?: unknown) => JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });

describe("fruition MCP server", () => {
  it("initialises and lists eleven read-only tools, send_enquiry and book_call", async () => {
    const init = await (await post(rpc("initialize", { protocolVersion: "2025-06-18" }))).json();
    expect(init.result.protocolVersion).toBe("2025-06-18");
    const list = await (await post(rpc("tools/list"))).json();
    expect(list.result.tools).toHaveLength(13);
    for (const t of list.result.tools) {
      if (t.name === "book_call") {
        expect(t.annotations.readOnlyHint).toBe(false);
        expect(t.inputSchema.required).toEqual(["start", "timezone", "region", "name", "email", "user_confirmed"]);
      } else if (t.name === "send_enquiry") {
        expect(t.title).toBe("Send an enquiry");
        expect(t.annotations).toEqual({ readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true });
        expect(t.inputSchema.required).toEqual(["name", "email", "message", "user_confirmed"]);
      } else {
        expect(t.annotations.readOnlyHint, t.name).toBe(true);
      }
    }
  });

  it("answers every read tool with data that has no dashes and only public links", async () => {
    for (const { name } of TOOLS.filter((t) => t.annotations.readOnlyHint && t.name !== "ask_implementation_calculator")) {
      const result = await callTool(name, name === "get_case_study" ? { slug: "givergy" } : name === "build_quote_estimate" ? { platform: "monday.com", users: 20, teams: 1 } : {});
      expect(result.isError, name).toBeUndefined();
      expect(result.content[0].text, name).not.toMatch(/[\u2013\u2014]/);
      for (const url of result.content[0].text.match(/https?:\/\/[^"\s)]+/g) ?? []) {
        expect(url).toMatch(/^https:\/\/(www\.fruitionservices\.io|www\.linkedin\.com\/company\/fruition-services)/);
      }
    }
  });

  it("finds case studies and FAQs by words", async () => {
    const cases = (await callTool("search_case_studies", { query: "air conditioning" })).structuredContent as { case_studies: { slug: string }[] };
    expect(cases.case_studies[0].slug).toBe("bl-air-conditioning");
    const faqs = (await callTool("get_faqs", { topic: "atlassian", limit: 2 })).structuredContent as { faqs: unknown[] };
    expect(faqs.faqs).toHaveLength(2);
    expect((await callTool("get_case_study", { slug: "nope" })).isError).toBe(true);
  });

  it("handles notifications, bad input, unknown tools and GET", async () => {
    expect(await handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
    const bad = await post("{nope");
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe(-32700);
    expect((await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "x" } }))?.error?.code).toBe(-32602);
    expect((await post("x".repeat(64_001))).status).toBe(413);
    expect((await post(rpc("ping"), ["other"])).status).toBe(404);
    expect((await GET(new Request(`${SITE}/api/mcp`), at())).status).toBe(405);
    expect((await GET(new Request(`${SITE}/api/mcp`, { headers: { accept: "text/html" } }), at())).status).toBe(302);
    expect((await GET(new Request(`${SITE}/api/mcp/server-card`), at(["server-card"]))).status).toBe(200);
  });
});

describe("send_enquiry", () => {
  const good = { name: "Sam Lee", email: "sam@example.com", message: "We want help setting up monday.com for our sales team.", user_confirmed: true };
  let n = 0;
  // A new address per test so the hourly limit of one test never leaks into the next.
  const call = (args: Record<string, unknown>, ip = `10.0.0.${++n}`) => callTool("send_enquiry", args, { ip, country: "AU" });

  beforeEach(() => {
    submitContact.mockClear();
    submitContact.mockResolvedValue(true);
  });

  it("sends once with the agent source and returns a short result", async () => {
    const result = await call({ ...good, phone: "+61 400 000 000", company: "Acme" });
    expect(result.isError).toBeUndefined();
    expect(result.structuredContent?.sent).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/monday|board|[\u2013\u2014]/i);
    expect(submitContact).toHaveBeenCalledTimes(1);
    expect(submitContact).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Sam Lee", email: "sam@example.com", company: "Acme", phone: "+61 400 000 000", source: "AI agent via MCP", emailSource: "AI agent via MCP", country: "AU" }),
    );
  });

  it("refuses unless user_confirmed is exactly true", async () => {
    for (const user_confirmed of [false, "true", 1, undefined]) {
      const result = await call({ ...good, user_confirmed });
      expect(result.isError).toBe(true);
      expect(result.structuredContent?.sent).toBe(false);
      expect(String(result.structuredContent?.message)).toContain("user_confirmed");
    }
    expect(submitContact).not.toHaveBeenCalled();
  });

  it("refuses bad input without sending", async () => {
    const bad: Record<string, unknown>[] = [
      { ...good, email: "not-an-email" },
      { ...good, email: "a@b.com, c@d.com" },
      { ...good, name: " " },
      { ...good, message: "short" },
      { ...good, message: "x".repeat(2001) },
      { ...good, message: "see https://a.example https://b.example https://c.example for details" },
      { ...good, message: "https://a.example/some/long/path" },
      { ...good, phone: "call me maybe" },
    ];
    for (const args of bad) {
      const result = await call(args);
      expect(result.isError, JSON.stringify(args)).toBe(true);
      expect(result.structuredContent?.sent).toBe(false);
    }
    expect(submitContact).not.toHaveBeenCalled();
  });

  it("strips HTML and control characters before sending", async () => {
    await call({ ...good, name: "Sam <b>Lee</b>\u0000", company: "<script>x</script>Acme", message: "Need help with <i>monday.com</i> setup\u0007 for sales.\n\n\n\nThanks" });
    const sent = (submitContact.mock.calls[0] as unknown as [Record<string, string>])[0];
    expect(sent.name).toBe("Sam Lee");
    expect(sent.company).toBe("x Acme");
    expect(sent.message).toBe("Need help with monday.com setup for sales.\n\nThanks");
  });

  it("limits real sends to five an hour per IP, and refused calls do not count", async () => {
    const ip = "10.9.9.9";
    for (let i = 0; i < 20; i++) await call({ ...good, user_confirmed: false }, ip);
    for (let i = 0; i < 5; i++) expect((await call(good, ip)).isError, `send ${i + 1}`).toBeUndefined();
    const sixth = await call(good, ip);
    expect(sixth.isError).toBe(true);
    expect(String(sixth.structuredContent?.message)).toContain("limit");
    expect(submitContact).toHaveBeenCalledTimes(5);
    expect((await call(good, "10.9.9.10")).isError).toBeUndefined();
  });

  it("reports sent false when no channel took it", async () => {
    submitContact.mockResolvedValue(false);
    const result = await call(good);
    expect(result.isError).toBe(true);
    expect(result.structuredContent?.sent).toBe(false);
  });
});

describe("send_enquiry routing", () => {
  it("prefers the person's country or timezone over the agent's connection", async () => {
    submitContact.mockClear();
    const good = { name: "Sam Lee", email: "sam@example.com", message: "We want help setting up monday.com for our sales team.", user_confirmed: true };
    await callTool("send_enquiry", { ...good, country: "sg" }, { ip: "10.1.1.1", country: "US" });
    expect(submitContact).toHaveBeenLastCalledWith(expect.objectContaining({ country: "SG", timezone: undefined }));
    await callTool("send_enquiry", { ...good, timezone: "Europe/London" }, { ip: "10.1.1.2", country: "US" });
    expect(submitContact).toHaveBeenLastCalledWith(expect.objectContaining({ country: undefined, timezone: "Europe/London" }));
    await callTool("send_enquiry", good, { ip: "10.1.1.3", country: "US" });
    expect(submitContact).toHaveBeenLastCalledWith(expect.objectContaining({ country: "US" }));
  });
});

describe("booking", () => {
  let n = 0;
  const ip = () => `10.2.0.${++n}`;
  const good = { start: SLOT_A, timezone: "Asia/Singapore", region: "SEA", name: "Sam Lee", email: "sam@example.com", company: "Acme", services: ["monday.com"], message: "CRM for 20 people", user_confirmed: true };

  beforeEach(() => {
    pushSchedulerLead.mockClear();
    getAvailableSlots.mockClear();
  });

  it("lists free times in the person's zone for their region", async () => {
    const r = (await callTool("get_booking_times", { timezone: "Asia/Singapore" }, { ip: ip(), country: "US" })).structuredContent as Record<string, unknown>;
    expect(r.region).toBe("SEA");
    expect(getAvailableSlots).toHaveBeenCalledWith("SEA");
    expect(r.timezone).toBe("Asia/Singapore");
    const times = r.times as { start: string; local: string }[];
    expect(times.map((t) => t.start)).toEqual([SLOT_A, SLOT_B]);
    expect(times[0].local).toMatch(/\d{2}:\d{2}$/);
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Singapore" }).format(new Date(SLOT_B));
    const one = (await callTool("get_booking_times", { region: "UK", date: day, timezone: "Asia/Singapore" }, { ip: ip() })).structuredContent as { region: string; times: { start: string }[] };
    expect(one.region).toBe("UK");
    expect(one.times.map((t) => t.start)).toEqual([SLOT_B]);
  });

  it("records the lead and returns the prefilled Calendly link for that slot", async () => {
    const result = await callTool("book_call", good, { ip: ip(), country: "US" });
    expect(result.isError).toBeUndefined();
    const r = result.structuredContent as Record<string, string>;
    expect(r.confirm_url).toMatch(/^https:\/\/calendly\.com\//);
    expect(r.confirm_url).toContain("email=sam%40example.com");
    expect(JSON.stringify(r)).not.toMatch(/monday\.com\/boards|[\u2013\u2014]/);
    expect(pushSchedulerLead).toHaveBeenCalledTimes(1);
    expect(pushSchedulerLead).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Sam Lee", email: "sam@example.com", company: "Acme", region: "SEA", source: "AI agent via MCP", meetingStart: SLOT_A, timezone: "Asia/Singapore" }),
    );
  });

  it("refuses without consent, a free slot or valid details, and records nothing", async () => {
    const bad: Record<string, unknown>[] = [
      { ...good, user_confirmed: "true" },
      { ...good, region: "MARS" },
      { ...good, timezone: "Not/AZone" },
      { ...good, start: new Date(Date.parse(SLOT_A) + 15 * 60_000).toISOString() },
      { ...good, start: "2020-01-01T00:00:00Z" },
      { ...good, email: "nope" },
      { ...good, phone: "call me" },
    ];
    for (const args of bad) {
      const result = await callTool("book_call", args, { ip: ip() });
      expect(result.isError, JSON.stringify(args)).toBe(true);
      expect(result.structuredContent?.booked).toBe(false);
    }
    expect(pushSchedulerLead).not.toHaveBeenCalled();
  });

  it("limits bookings to five an hour per IP", async () => {
    const same = "10.3.3.3";
    for (let i = 0; i < 5; i++) expect((await callTool("book_call", good, { ip: same })).isError, `booking ${i + 1}`).toBeUndefined();
    expect((await callTool("book_call", good, { ip: same })).isError).toBe(true);
    expect(pushSchedulerLead).toHaveBeenCalledTimes(5);
  });
});

describe("build_quote_estimate", () => {
  it("picks the monday.com tier by size and labels it an estimate", () => {
    const small: any = quoteEstimate({ platform: "monday.com", users: 20, teams: 1 });
    expect(small.estimate.from_price).toBe("US$2,500");
    expect(small.disclaimer).toMatch(/not a binding quote/);
    expect((quoteEstimate({ platform: "monday.com", users: 40, teams: 2 }) as any).estimate.from_price).toBe("US$5,000");
    expect((quoteEstimate({ platform: "monday.com", users: 200, teams: 4 }) as any).estimate.package).toBe("Deployed Engineer");
  });
});
