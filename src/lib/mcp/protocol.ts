// A small stateless MCP server over Streamable HTTP (JSON responses, no sessions, no SSE). It is hand-written so the
// site keeps zero new dependencies: the surface is `initialize`, `ping`, `tools/list` and `tools/call`.
// Spec: https://modelcontextprotocol.io/specification/2025-11-25/basic/transports (Streamable HTTP).
import { SERVER_INFO, INSTRUCTIONS } from "./info";
import { TOOLS, callTool, type CallContext } from "./tools";

export const LATEST_PROTOCOL = "2025-11-25";
export const PROTOCOLS = [LATEST_PROTOCOL, "2025-06-18", "2025-03-26", "2024-11-05"];

type Id = string | number | null;
type RpcRequest = { jsonrpc?: string; id?: Id; method?: string; params?: Record<string, unknown> };
export type RpcResponse = { jsonrpc: "2.0"; id: Id; result?: unknown; error?: { code: number; message: string; data?: unknown } };

const ok = (id: Id, result: unknown): RpcResponse => ({ jsonrpc: "2.0", id, result });
const fail = (id: Id, code: number, message: string): RpcResponse => ({ jsonrpc: "2.0", id, error: { code, message } });

/** One JSON-RPC message. Returns null for a notification (no id), which the transport answers 202. */
export async function handleMessage(msg: unknown, ctx: CallContext = {}): Promise<RpcResponse | null> {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return fail(null, -32600, "Invalid Request");
  const m = msg as RpcRequest;
  const hasId = m.id !== undefined && m.id !== null;
  if (m.jsonrpc !== "2.0" || typeof m.method !== "string") {
    // A response or malformed object. Responses from clients (no method) are acknowledged silently.
    return hasId && typeof m.method !== "string" && "result" in (m as object) ? null : fail(hasId ? (m.id as Id) : null, -32600, "Invalid Request");
  }
  if (!hasId) return null; // notifications/initialized, notifications/cancelled, ...
  const id = m.id as Id;
  const params = m.params ?? {};

  switch (m.method) {
    case "initialize": {
      const wanted = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      return ok(id, {
        protocolVersion: PROTOCOLS.includes(wanted) ? wanted : LATEST_PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations })) });
    case "tools/call": {
      const name = typeof params.name === "string" ? params.name : "";
      const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? (params.arguments as Record<string, unknown>) : {};
      if (!TOOLS.some((t) => t.name === name)) return fail(id, -32602, `Unknown tool: ${name || "(none)"}`);
      return ok(id, await callTool(name, args, ctx));
    }
    case "resources/list":
      return ok(id, { resources: [] });
    case "prompts/list":
      return ok(id, { prompts: [] });
    default:
      return fail(id, -32601, `Method not found: ${m.method}`);
  }
}
