// ─────────────────────────────────────────────────────────────────────────────
// openrouter.ts — read the OWNER's real AI spend from OpenRouter (SERVER-ONLY).
//
// OpenRouter is the billing ledger, so it's the source of truth for real money —
// no database needed. GET /api/v1/key returns daily/weekly/monthly/total usage in
// USD plus the key's credit limit + remaining. We surface this in /admin so the
// owner sees actual spend and gets warned when no spend limit is set (an uncapped
// key is the real "blow the bill" risk). Degrades to null with no key or on error.
// ─────────────────────────────────────────────────────────────────────────────

export type OpenRouterUsage = {
  /** $ spent today / this week / this month / all-time on this key. */
  usageToday: number;
  usageWeek: number;
  usageMonth: number;
  usageTotal: number;
  /** Credit limit in USD, or null when the key is UNCAPPED (the bill can run away). */
  limit: number | null;
  /** Remaining under the limit, or null when uncapped. */
  remaining: number | null;
  isFreeTier: boolean;
  /** Masked key label from OpenRouter (e.g. "sk-or-v1-fab...d35") — safe to show. */
  label: string;
};

/**
 * A PUBLIC-SAFE site budget readout: how much of the key's spend limit is used,
 * as a percentage only — NO dollar figures. Derived from OpenRouter so it's the
 * one real, cross-instance "how close to the ceiling" signal, with no database.
 * This is what non-owners may see on /usage; the dollar fields above stay
 * owner-only.
 */
export type SiteBudget = {
  /** 0–100, share of the OpenRouter key's spend limit consumed (1 decimal). */
  pctUsed: number;
};

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/**
 * Reduce the owner's spend to a public-safe percentage of the key's limit.
 * Returns null when there's no data or the key is UNCAPPED (no limit → no
 * meaningful "% of budget", and nothing to reveal). Pure — unit-tested.
 */
export function deriveSiteBudget(usage: OpenRouterUsage | null): SiteBudget | null {
  if (!usage || usage.limit == null || !(usage.limit > 0)) return null;
  const remaining = usage.remaining ?? 0;
  const used = Math.min(usage.limit, Math.max(0, usage.limit - remaining));
  return { pctUsed: Math.round((used / usage.limit) * 1000) / 10 };
}

// A short in-process cache. The PUBLIC /usage readout now derives its site-budget
// gauge from this, so it can be hit by every visitor on a poll — without the cache
// that would call OpenRouter on each request (latency + rate limits). 60s is fresh
// enough for a budget gauge; per-instance staleness is harmless.
const CACHE_TTL_MS = 60_000;
let cache: { at: number; data: OpenRouterUsage | null } | null = null;

/**
 * Fetch the owner's spend from OpenRouter (cached ~60s). Returns null when no key
 * is set (demo mode) or the request fails — callers treat null as "no spend data
 * to show". The raw result holds dollars, so only expose it to the owner; use
 * deriveSiteBudget() for anything public.
 */
export async function getOpenRouterUsage(): Promise<OpenRouterUsage | null> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return null;
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.data;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Record<string, unknown> };
    const d = json.data ?? {};
    const data: OpenRouterUsage = {
      usageToday: num(d.usage_daily),
      usageWeek: num(d.usage_weekly),
      usageMonth: num(d.usage_monthly),
      usageTotal: num(d.usage),
      limit: d.limit == null ? null : num(d.limit),
      remaining: d.limit_remaining == null ? null : num(d.limit_remaining),
      isFreeTier: Boolean(d.is_free_tier),
      label: typeof d.label === "string" ? d.label : "",
    };
    cache = { at: Date.now(), data };
    return data;
  } catch {
    return null;
  }
}
