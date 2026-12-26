import type { NextRequest } from "next/server";

interface Rule {
  max: number;
  perMs: number;
}
const MINUTE = 60_000;
/** Per visitor, and a ceiling for everyone together so a busy day cannot run up a bill. */
const RULES = {
  post: { each: { max: 20, perMs: 10 * MINUTE }, all: { max: 600, perMs: 60 * MINUTE } },
  ai: { each: { max: 40, perMs: 60 * MINUTE }, all: { max: Number(process.env.AI_DAILY_LIMIT ?? 600), perMs: 24 * 60 * MINUTE } },
  state: { each: { max: 240, perMs: 10 * MINUTE }, all: { max: 60_000, perMs: 60 * MINUTE } },
  tsenta: { each: { max: 6, perMs: 60 * MINUTE }, all: { max: 300, perMs: 60 * MINUTE } },
} satisfies Record<string, { each: Rule; all: Rule }>;

const seen = new Map<string, { count: number; until: number }>();

function take(key: string, { max, perMs }: Rule, cost: number, now: number): boolean {
  const slot = seen.get(key);
  if (!slot || slot.until <= now) {
    if (seen.size > 20_000) for (const [k, v] of seen) if (v.until <= now) seen.delete(k);
    seen.set(key, { count: cost, until: now + perMs });
    return cost <= max;
  }
  if (slot.count + cost > max) return false;
  slot.count += cost;
  return true;
}

/** Counted in memory, per server instance. Addresses are never written down. */
export function allow(kind: keyof typeof RULES, who: string, cost = 1, now = Date.now()): boolean {
  return take(`${kind}:${who}`, RULES[kind].each, cost, now) && take(`${kind}:*`, RULES[kind].all, cost, now);
}

export const visitor = (req: NextRequest): string =>
  req.headers.get("x-vercel-forwarded-for") ?? req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

/** Only our own pages may change anything. */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}
