// Public MCP server, read-only except the send_enquiry and book_call tools (Streamable HTTP, JSON) at /api/mcp, with its server card at /api/mcp/server-card.
// One optional catch-all route serves both, which keeps the Worker bundle small (docs/architecture.md section 7.3).
import { SERVER_CARD } from "@/lib/mcp/card";
import { SITE } from "@/lib/mcp/data";
import { handleMessage, PROTOCOLS, type RpcResponse } from "@/lib/mcp/protocol";
import { allow, clientIp } from "@/lib/mcp/ratelimit";

export const dynamic = "force-dynamic";

const MAX_BODY = 64_000;
const MAX_BATCH = 20;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

type Ctx = { params: Promise<{ path?: string[] }> };

const sub = async (ctx: Ctx) => ((await ctx.params).path ?? []).join("/");

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });

const rpcError = (code: number, message: string, status: number, headers?: Record<string, string>) =>
  json({ jsonrpc: "2.0", id: null, error: { code, message } }, status, headers);

const notFound = () => json({ error: "Not found" }, 404);

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(req: Request, ctx: Ctx) {
  const path = await sub(ctx);
  if (path === "server-card") {
    return json(SERVER_CARD, 200, { "Content-Type": "application/mcp-server-card+json; charset=utf-8", "Cache-Control": "public, max-age=3600" });
  }
  if (path) return notFound();
  if (req.headers.get("accept")?.includes("text/html")) return Response.redirect(`${SITE}/`, 302);
  return rpcError(-32000, "This MCP server takes POST requests only.", 405, { Allow: "POST, OPTIONS" });
}

export function DELETE() {
  return rpcError(-32000, "This server keeps no sessions.", 405, { Allow: "POST, OPTIONS" });
}

export async function POST(req: Request, ctx: Ctx) {
  if (await sub(ctx)) return notFound();
  if (!allow(`mcp:${clientIp(req)}`, 120, 60_000)) return rpcError(-32000, "Too many requests. Try again in a minute.", 429, { "Retry-After": "60" });

  const version = req.headers.get("mcp-protocol-version");
  if (version && !PROTOCOLS.includes(version)) return rpcError(-32000, `Unsupported MCP-Protocol-Version: ${version}`, 400);

  const raw = await req.text();
  if (raw.length > MAX_BODY) return rpcError(-32600, "Request too large.", 413);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return rpcError(-32700, "Parse error", 400);
  }

  const caller = { ip: clientIp(req), country: req.headers.get("cf-ipcountry") ?? undefined };

  if (Array.isArray(body)) {
    if (!body.length || body.length > MAX_BATCH) return rpcError(-32600, "Invalid Request", 400);
    const replies: RpcResponse[] = [];
    for (const m of body) {
      const r = await handleMessage(m, caller);
      if (r) replies.push(r);
    }
    return replies.length ? json(replies) : new Response(null, { status: 202, headers: CORS });
  }

  const reply = await handleMessage(body, caller);
  return reply ? json(reply) : new Response(null, { status: 202, headers: CORS });
}
