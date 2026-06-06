import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { JSONValue } from "ai";
import { config } from "@/lib/config";
import { resolveModelChain } from "@/lib/ai/model-chain";

/**
 * The OpenRouter brain. Everything here degrades: with no OPENROUTER_API_KEY
 * the provider is still constructed (with an empty key), but the chat route
 * checks `hasOpenRouter()` first and falls back to demo mode, so we never call
 * the API without a key.
 */

/** True when an OpenRouter key is present (real chat is possible). */
export function hasOpenRouter(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

/**
 * Cap on model output tokens for every LLM call. Without it the AI SDK lets the
 * provider default to the model's MAX output (65k+ on Gemini), which OpenRouter
 * pre-authorizes credits for — failing on low-balance/BYOK accounts before the
 * (≈$0) BYOK cost even applies. A few thousand tokens covers a chat reply, an
 * interview turn, a distilled note, or a full theme JSON.
 */
export const MAX_OUTPUT_TOKENS = 8192;

/**
 * Resolve a chat model from OpenRouter. Identity (Referer/Title) is sourced
 * from the site config so OpenRouter can attribute traffic to this deployment.
 */
export function getChatModel(modelId?: string) {
  const openrouter = createOpenRouter({
    apiKey: process.env.OPENROUTER_API_KEY ?? "",
    headers: {
      "HTTP-Referer": config.site.url,
      "X-Title": config.site.name,
    },
  });
  return openrouter.chat(modelId ?? config.models.default);
}

/**
 * Provider options passed to `streamText`. OpenRouter reads model fallbacks and
 * the provider routing preferences from here (see SPEC §7). The values are all
 * JSON-serializable; the inner record is typed as `Record<string, JSONValue>`
 * to satisfy the AI SDK's `ProviderOptions` contract.
 */
export function openrouterProviderOptions(): Record<
  string,
  Record<string, JSONValue>
> {
  const r = config.models.routing;
  const provider: Record<string, JSONValue> = {
    allow_fallbacks: r.allow_fallbacks,
    require_parameters: r.require_parameters,
  };
  if (r.sort) provider.sort = r.sort;

  const openrouter: Record<string, JSONValue> = { provider };

  // `models` is OpenRouter's routing chain — set EXPLICITLY so the billing intent
  // is on the wire, never left to implicit defaults. Off → only the chosen model
  // (no paid fallback reachable); on → default first, then fallbacks. See
  // resolveModelChain (unit-tested) for the rule.
  const models = resolveModelChain(
    config.models.default,
    config.models.fallbacks,
    r.allow_fallbacks,
  );
  if (models) openrouter.models = models;

  return { openrouter };
}
