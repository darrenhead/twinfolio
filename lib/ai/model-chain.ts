// ─────────────────────────────────────────────────────────────────────────────
// model-chain.ts — pure resolver for OpenRouter's `models` routing array.
//
// Split out from openrouter.ts so the billing-safety rule can be unit-tested with
// no config/provider coupling. This is the money path: when fallbacks are OFF we
// must pin to ONLY the chosen model, so a rate-limited free default fails
// gracefully instead of silently routing to a PAID fallback.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build the OpenRouter `models` chain for a given config.
 *
 * - fallbacks OFF: `[default]` (or `undefined` if no default) — single-model,
 *   no paid fallback can ever be reached.
 * - fallbacks ON (and some configured): the default FIRST, then the fallbacks,
 *   deduped, tried in order.
 *
 * Returns `undefined` when there is nothing meaningful to send (no default).
 */
export function resolveModelChain(
  defaultModel: string,
  fallbacks: string[],
  allowFallbacks: boolean,
): string[] | undefined {
  if (allowFallbacks && fallbacks.length > 0) {
    return [defaultModel, ...fallbacks].filter((m, i, a) => Boolean(m) && a.indexOf(m) === i);
  }
  if (defaultModel) return [defaultModel];
  return undefined;
}
