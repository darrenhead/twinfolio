/**
 * Rough cost projection for the usage caps, given the selected model's price.
 *
 * OpenRouter prices prompt and completion tokens separately; we blend them
 * ~75/25 (prompt-heavy, matching the catalog's ranking weight) and assume an
 * average tokens-per-turn. Deliberately a ballpark — surfaced with a "rough
 * estimate" caveat so owners can sanity-check their caps, not bill against it.
 */

export type CostInputs = {
  /** USD per 1M prompt tokens (null = unknown / catalog unavailable). */
  promptPerM: number | null;
  /** USD per 1M completion tokens. */
  completionPerM: number | null;
  /** Average total tokens per turn (prompt + completion). */
  tokensPerTurn: number;
  perVisitorDailyTurns: number;
  siteDailyTurns: number;
  siteDailyTokens: number;
};

export type CostEstimate = {
  /** False when the model's price is unknown — caller should hide the estimate. */
  known: boolean;
  isFree: boolean;
  /** Blended USD per turn. */
  perTurnUsd: number;
  /** Max USD/day a single visitor could spend at their cap. */
  perVisitorUsd: number;
  /** Max USD/day site-wide — bounded by whichever cap (turns or tokens) binds first. */
  siteUsd: number;
};

export function estimateUsageCost(i: CostInputs): CostEstimate {
  const known = i.promptPerM != null && i.completionPerM != null;
  if (!known) {
    return { known: false, isFree: false, perTurnUsd: 0, perVisitorUsd: 0, siteUsd: 0 };
  }
  const p = i.promptPerM as number;
  const c = i.completionPerM as number;
  const isFree = p === 0 && c === 0;
  const blendedPerM = p * 0.75 + c * 0.25;
  const perTurnUsd = (blendedPerM * i.tokensPerTurn) / 1e6;
  const perVisitorUsd = perTurnUsd * Math.max(0, i.perVisitorDailyTurns);
  const siteByTurns = perTurnUsd * Math.max(0, i.siteDailyTurns);
  const siteByTokens = (blendedPerM * Math.max(0, i.siteDailyTokens)) / 1e6;
  const siteUsd = Math.min(siteByTurns, siteByTokens);
  return { known: true, isFree, perTurnUsd, perVisitorUsd, siteUsd };
}

/** A next-intl formatter (`useFormatter()`), used to render currency in the
 *  active locale. Type-only import — no runtime coupling. */
type MoneyFormatter = ReturnType<typeof import("next-intl").useFormatter>;

/**
 * Compact USD formatter: $0 free, sub-cent rolls up to "< $0.01". Pass a
 * next-intl formatter (`useFormatter()`) to localize the symbol + separators.
 */
export function formatUsd(n: number, format?: MoneyFormatter): string {
  const usd = (v: number, frac: number) =>
    format
      ? format.number(v, {
          style: "currency",
          currency: "USD",
          minimumFractionDigits: frac,
          maximumFractionDigits: frac,
        })
      : `$${frac === 0 ? Math.round(v).toLocaleString() : v.toFixed(frac)}`;
  if (n <= 0) return usd(0, 0);
  if (n < 0.01) return `< ${usd(0.01, 2)}`;
  if (n < 100) return usd(n, 2);
  return usd(Math.round(n), 0);
}
