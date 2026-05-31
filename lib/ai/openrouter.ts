import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { JSONValue } from "ai";
import { config } from "@/lib/config";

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
  const routing: Record<string, JSONValue> = {
    allow_fallbacks: config.models.routing.allow_fallbacks,
    require_parameters: config.models.routing.require_parameters,
  };
  if (config.models.routing.sort) routing.sort = config.models.routing.sort;

  return {
    openrouter: {
      models: config.models.fallbacks,
      provider: routing,
    },
  };
}
