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

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/**
 * Fetch the owner's spend from OpenRouter. Returns null when no key is set (demo
 * mode) or the request fails — callers treat null as "no spend data to show".
 */
export async function getOpenRouterUsage(): Promise<OpenRouterUsage | null> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Record<string, unknown> };
    const d = json.data ?? {};
    return {
      usageToday: num(d.usage_daily),
      usageWeek: num(d.usage_weekly),
      usageMonth: num(d.usage_monthly),
      usageTotal: num(d.usage),
      limit: d.limit == null ? null : num(d.limit),
      remaining: d.limit_remaining == null ? null : num(d.limit_remaining),
      isFreeTier: Boolean(d.is_free_tier),
      label: typeof d.label === "string" ? d.label : "",
    };
  } catch {
    return null;
  }
}
