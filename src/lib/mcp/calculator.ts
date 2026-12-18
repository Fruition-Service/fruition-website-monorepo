// Implementation Calculator tools for the MCP server.
// ask_implementation_calculator runs the same agent turn as /api/ask-fruit/chat, in process (no HTTP hop, no Origin check),
// under the same kill switch, per-visitor and per-IP limits and daily spend cap. build_quote_estimate is plain arithmetic
// over the published package prices in data.ts: no model call, no cost.
import { DEFAULT_MODEL, runTurn } from "@/lib/askFruit/agent";
import { setKnowledgeOrigin } from "@/lib/askFruit/knowledge";
import { askFruitEnabled, limitBreach } from "@/lib/askFruit/server";
import { EvaluationStore, getUsage, logTurn, newEvaluation } from "@/lib/askFruit/store";
import { MAX_MESSAGE_CHARS, type EvaluationDetail } from "@/lib/askFruit/types";
import { SITE } from "./data";

export const MCP_TITLE_PREFIX = "MCP: ";
const WORKSPACE_URL = `${SITE}/ask-fruit/workspace`;
const BOOK_URL = `${SITE}/contact-us#book`;
const PRICING_URL = `${SITE}/implementation-packages`;

/** A stable uuid-shaped visitor id per caller IP, so a conversation_id only resumes for the caller that made it. */
async function mcpVisitor(ip: string): Promise<{ id: string; ipHash: string }> {
  const salt = process.env.ASK_FRUIT_IP_SALT || "ask-fruit";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:mcp:${ip}`));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
  return { id, ipHash: hex.slice(0, 32) };
}

export type CalculatorResult = { ok: true; answer: string; conversation_id: string; workspace_url: string; book_a_call: string } | { ok: false; message: string };

export async function askCalculator(question: string, conversationId: string | undefined, ip: string): Promise<CalculatorResult> {
  if (!askFruitEnabled()) return { ok: false, message: "The Implementation Calculator is offline right now. Try again later or use get_services for published prices." };
  if (question.length > MAX_MESSAGE_CHARS) return { ok: false, message: `Keep the question under ${MAX_MESSAGE_CHARS} characters.` };

  setKnowledgeOrigin(SITE);
  const { id: visitorId, ipHash } = await mcpVisitor(ip);
  try {
    const breach = limitBreach(await getUsage(visitorId, ipHash));
    if (breach) return { ok: false, message: breach.message };
  } catch (err) {
    console.error("[mcp] calculator usage check failed", err); // fail closed: no usage check, no cost ceiling
    return { ok: false, message: "The Implementation Calculator is offline right now. Try again shortly." };
  }

  const store = new EvaluationStore();
  let evaluation: EvaluationDetail;
  if (conversationId) {
    const existing = await store.get(visitorId, conversationId).catch(() => null);
    if (!existing) return { ok: false, message: "That conversation was not found. Leave conversation_id out to start a new one." };
    evaluation = existing;
  } else {
    evaluation = newEvaluation(`${MCP_TITLE_PREFIX}${question.replace(/\s+/g, " ").slice(0, 60)}`);
  }

  const model = process.env.ASK_FRUIT_MODEL || DEFAULT_MODEL;
  const startedAt = Date.now();
  const gen = runTurn({ evaluation, message: question, apiKey: process.env.OPENROUTER_API_KEY!, model, signal: AbortSignal.timeout(90_000) });
  const prior = evaluation.messages;
  let errorCode: string | null = null;
  let errorMessage = "";
  let outcome: Awaited<ReturnType<typeof gen.next>>["value"] | undefined;
  try {
    for (;;) {
      const next = await gen.next();
      if (next.done) {
        outcome = next.value;
        break;
      }
      if (next.value.type === "error") {
        errorCode = next.value.data.code;
        errorMessage = next.value.data.message;
      }
    }
  } catch (err) {
    console.error("[mcp] calculator turn crashed", err);
    errorCode = "INTERNAL_ERROR";
    errorMessage = "Something went wrong. Try again.";
  }
  const done = outcome && "reply" in outcome ? outcome : undefined;

  const now = new Date().toISOString();
  evaluation.messages = [
    ...prior,
    { id: crypto.randomUUID(), role: "user", markdown: question, status: "complete", created_at: now },
    { id: crypto.randomUUID(), role: "assistant", markdown: done?.reply ?? "", status: done && !done.failed ? "complete" : "failed", created_at: now },
  ];
  evaluation.match_count = evaluation.matches.length;
  evaluation.shortlist_count = evaluation.shortlist.length;
  await store.save(visitorId, evaluation).catch((err) => console.error("[mcp] calculator save failed", err));
  await logTurn({
    evaluation_id: evaluation.evaluation_id,
    visitor_id: visitorId,
    ip_hash: ipHash,
    status: done && !done.failed ? "completed" : "failed",
    error_code: errorCode,
    model,
    steps: done?.steps ?? 0,
    prompt_tokens: done?.usage.prompt_tokens ?? 0,
    completion_tokens: done?.usage.completion_tokens ?? 0,
    cost_usd: Math.round((done?.usage.cost ?? 0) * 1e6) / 1e6,
    latency_ms: Date.now() - startedAt,
  });

  if (!done || done.failed) return { ok: false, message: errorMessage || "The Implementation Calculator could not answer. Try again." };
  return { ok: true, answer: done.reply, conversation_id: evaluation.evaluation_id, workspace_url: WORKSPACE_URL, book_a_call: BOOK_URL };
}

// --- build_quote_estimate -----------------------------------------------------------------------------------------

export const ESTIMATE_PLATFORMS = ["monday.com", "Atlassian", "HubSpot", "AI consulting and agents", "Automation and integrations"] as const;
export type EstimatePlatform = (typeof ESTIMATE_PLATFORMS)[number];

type Estimate = {
  platform: EstimatePlatform;
  package: string;
  from_price: string | null;
  billing: "one-time" | "monthly" | "quoted";
  fits: string;
  assumptions: string[];
  excludes: string[];
};

const EXCLUDES = ["Software licences, which are bought from the vendor or through Fruition (see /licence-procurement).", "Custom scope found after a scoping call."];

/** Published starting prices only (PRICING in data.ts). Never a binding quote. */
export function buildEstimate(platform: EstimatePlatform, users: number | undefined, teams: number | undefined): Estimate {
  if (platform === "monday.com") {
    const u = users ?? 0;
    const t = teams ?? 1;
    const base = { platform, excludes: EXCLUDES };
    if (!users) {
      return { ...base, package: "Pick by size: Training & Optimisation (1 team, up to 25 users), Lock-Step (1 to 2 teams, up to 50), Monthly Support (multiple teams, up to 250)", from_price: null, billing: "quoted", fits: "Team size not given.", assumptions: ["Send users and teams for a package match."] };
    }
    if (u <= 25 && t <= 1) return { ...base, package: "Training & Optimisation", from_price: "A$1,250", billing: "one-time", fits: "1 team, up to 25 users. 5 hours remote; on-site doubles the hours for A$2,500.", assumptions: [`${u} users, ${t} team.`] };
    if (u <= 50 && t <= 2) return { ...base, package: "Lock-Step", from_price: "A$4,500", billing: "one-time", fits: "1 to 2 teams, up to 50 users. Remote; on-site doubles the hours for A$9,000.", assumptions: [`${u} users, ${t} teams.`] };
    if (u <= 250) return { ...base, package: "Monthly Support", from_price: "A$550", billing: "monthly", fits: "Multiple teams, up to 250 users.", assumptions: [`${u} users, ${t} teams.`, "Monthly retainer, so total depends on how long it runs."] };
    return { ...base, package: "Enterprise rollout", from_price: null, billing: "quoted", fits: "250+ users or several departments.", assumptions: [`${u} users.`, "Quoted after a scoping call."] };
  }
  const from: Record<Exclude<EstimatePlatform, "monday.com">, string> = {
    Atlassian: "A$10,000",
    HubSpot: "US$2,000",
    "AI consulting and agents": "A$5,000",
    "Automation and integrations": "A$3,000",
  };
  return {
    platform,
    package: `${platform} engagement`,
    from_price: from[platform],
    billing: "one-time",
    fits: "Mid-scope projects are priced after a scoping call.",
    assumptions: ["Starting price only. Final price depends on scope."],
    excludes: EXCLUDES,
  };
}

export function quoteEstimate(args: { platform: EstimatePlatform; users?: number; teams?: number; goals?: string; region?: string }) {
  const estimate = buildEstimate(args.platform, args.users, args.teams);
  return {
    estimate,
    disclaimer: "Estimate from Fruition's published starting prices, not a binding quote. A consultant confirms scope and final price on a free discovery call.",
    inputs: { users: args.users ?? null, teams: args.teams ?? null, goals: args.goals ?? null, region: args.region ?? null },
    pricing_page: PRICING_URL,
    explore_with_calculator: WORKSPACE_URL,
    book_a_call: BOOK_URL,
  };
}
