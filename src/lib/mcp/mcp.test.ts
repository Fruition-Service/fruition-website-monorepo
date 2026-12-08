// @vitest-environment node
import { describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/mcp/[[...path]]/route";
import { SITE } from "./data";
import { handleMessage } from "./protocol";
import { callTool, TOOLS } from "./tools";

const at = (path?: string[]) => ({ params: Promise.resolve({ path }) });
const post = (body: string, path?: string[]) => POST(new Request(`${SITE}/api/mcp`, { method: "POST", body }), at(path));
const rpc = (method: string, params?: unknown) => JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });

describe("fruition MCP server", () => {
  it("initialises and lists eight read-only tools", async () => {
    const init = await (await post(rpc("initialize", { protocolVersion: "2025-06-18" }))).json();
    expect(init.result.protocolVersion).toBe("2025-06-18");
    const list = await (await post(rpc("tools/list"))).json();
    expect(list.result.tools).toHaveLength(8);
    for (const t of list.result.tools) expect(t.annotations.readOnlyHint).toBe(true);
  });

  it("answers every tool with data that has no dashes and only public links", () => {
    for (const { name } of TOOLS) {
      const result = callTool(name, name === "get_case_study" ? { slug: "givergy" } : {});
      expect(result.isError, name).toBeUndefined();
      expect(result.content[0].text, name).not.toMatch(/[\u2013\u2014]/);
      for (const url of result.content[0].text.match(/https?:\/\/[^"\s)]+/g) ?? []) {
        expect(url).toMatch(/^https:\/\/(www\.fruitionservices\.io|www\.linkedin\.com\/company\/fruition-services)/);
      }
    }
  });

  it("finds case studies and FAQs by words", () => {
    const cases = callTool("search_case_studies", { query: "air conditioning" }).structuredContent as { case_studies: { slug: string }[] };
    expect(cases.case_studies[0].slug).toBe("bl-air-conditioning");
    const faqs = callTool("get_faqs", { topic: "atlassian", limit: 2 }).structuredContent as { faqs: unknown[] };
    expect(faqs.faqs).toHaveLength(2);
    expect(callTool("get_case_study", { slug: "nope" }).isError).toBe(true);
  });

  it("handles notifications, bad input, unknown tools and GET", async () => {
    expect(handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
    const bad = await post("{nope");
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe(-32700);
    expect(handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "x" } })?.error?.code).toBe(-32602);
    expect((await post("x".repeat(64_001))).status).toBe(413);
    expect((await post(rpc("ping"), ["other"])).status).toBe(404);
    expect((await GET(new Request(`${SITE}/api/mcp`), at())).status).toBe(405);
    expect((await GET(new Request(`${SITE}/api/mcp`, { headers: { accept: "text/html" } }), at())).status).toBe(302);
    expect((await GET(new Request(`${SITE}/api/mcp/server-card`), at(["server-card"]))).status).toBe(200);
  });
});
