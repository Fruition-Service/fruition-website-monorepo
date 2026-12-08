// Sliding-window rate limit kept in memory. Each warm Worker isolate counts for itself, so this stops a loop or a bot
// hammering one isolate, not a distributed flood; Cloudflare sits in front for that.
const hits = new Map<string, number[]>();
let lastSweep = 0;

/** True when the call is allowed (and counted). */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 86_400_000) hits.delete(k);
  }
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function clientIp(req: Request): string {
  return req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
