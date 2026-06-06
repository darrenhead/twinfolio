// ─────────────────────────────────────────────────────────────────────────────
// model-chain.ts — pure resolver for OpenRouter's `models` routing array.
//
// Split out from openrouter.ts so the billing-safety rule can be unit-tested with
// no config/provider coupling. This is the money path, and the rule is
// TIER-MATCHED: the fallback tier always matches the default's tier.
//
//   - FREE default  → free-only fallbacks, ALWAYS. Free models cost nothing, so
//     `allow_fallbacks` (a "may I spend money?" gate) does not apply — we add
//     resilience with zero billing risk, and a free default NEVER silently
//     routes to a paid fallback.
//   - PAID default  → unchanged: the configured (possibly paid) fallbacks are
//     reachable only when `allow_fallbacks` is on; off → single-model.
// ─────────────────────────────────────────────────────────────────────────────

/** True for OpenRouter's $0 tier — every free model carries the `:free` suffix. */
export function isFreeModel(id: string): boolean {
  return id.trim().endsWith(":free");
}

/**
 * Suggested fallbacks for the "Suggested" button in Settings → Models — a cheap,
 * BYOK-friendly Gemini plus a free safety net. Purely a UI starting point the
 * owner edits/removes; NEVER auto-injected into routing. Verified against the
 * live OpenRouter catalog on 2026-06-06 (ids rotate — refresh if they 404).
 */
export const SUGGESTED_FALLBACKS: readonly string[] = [
  "google/gemini-2.5-flash-lite",
  "meta-llama/llama-3.3-70b-instruct:free",
];

/**
 * OpenRouter's `models` routing array is capped — the API (and some gateways)
 * reject more than 3 entries. The default plus a couple of fallbacks is plenty.
 */
export const MAX_MODELS_IN_CHAIN = 3;

/**
 * Build the OpenRouter `models` chain from the OWNER'S configured models. Returns
 * `undefined` when there's nothing meaningful to send (no default). Always ≤
 * {@link MAX_MODELS_IN_CHAIN}. Nothing is hardcoded — the owner picks the
 * fallbacks in Settings → Models.
 */
export function resolveModelChain(
  defaultModel: string,
  fallbacks: string[],
  allowFallbacks: boolean,
): string[] | undefined {
  const build = (arr: string[]) =>
    arr.filter((m, i, a) => Boolean(m) && a.indexOf(m) === i).slice(0, MAX_MODELS_IN_CHAIN);

  if (!defaultModel) return undefined;

  // FREE default → keep only the owner's FREE fallbacks (cost-free, so applied
  // regardless of the toggle); paid fallbacks are dropped so a free default never
  // silently bills.
  if (isFreeModel(defaultModel)) {
    return build([defaultModel, ...fallbacks.filter(isFreeModel)]);
  }

  // PAID default → the owner's configured fallbacks, only when fallbacks are on.
  if (allowFallbacks && fallbacks.length > 0) {
    return build([defaultModel, ...fallbacks]);
  }
  return [defaultModel];
}
