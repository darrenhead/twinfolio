"use client";

import { cn } from "@/lib/utils";

/**
 * Brand logos for AI model ids.
 *
 * The provider is derived from the slug before the first "/" in an OpenRouter
 * model id (e.g. "openai/gpt-4o" → openai), with any leading routing marker
 * (a "~" alias prefix) stripped. Known providers render their real brand mark
 * from `public/brands/<provider>.svg` (sourced from lobehub/icons — trademarks
 * belong to their respective owners); unknown providers fall back to a tasteful
 * monogram chip. Logos load as <img>, so the SVGs never execute script.
 */

type ProviderKey =
  | "openai"
  | "anthropic"
  | "google"
  | "meta"
  | "mistral"
  | "xai"
  | "deepseek"
  | "cohere"
  | "qwen"
  | "perplexity"
  | "moonshot";

const PROVIDER_NAME: Record<ProviderKey, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  meta: "Meta",
  mistral: "Mistral",
  xai: "xAI",
  deepseek: "DeepSeek",
  cohere: "Cohere",
  qwen: "Qwen",
  perplexity: "Perplexity",
  moonshot: "Moonshot",
};

/** Map the raw slug (lowercased, marker-stripped) to a canonical provider. */
function resolveProvider(slug: string): ProviderKey | null {
  switch (slug) {
    case "openai":
      return "openai";
    case "anthropic":
    case "claude":
      return "anthropic";
    case "google":
    case "google-vertex":
    case "googleai":
    case "gemini":
      return "google";
    case "meta":
    case "meta-llama":
    case "llama":
      return "meta";
    case "mistralai":
    case "mistral":
      return "mistral";
    case "x-ai":
    case "xai":
    case "grok":
      return "xai";
    case "deepseek":
      return "deepseek";
    case "cohere":
      return "cohere";
    case "qwen":
    case "qwen3":
    case "alibaba":
      return "qwen";
    case "perplexity":
      return "perplexity";
    case "moonshotai":
    case "moonshot":
    case "kimi":
      return "moonshot";
    default:
      return null;
  }
}

/** Provider slug = the part before the first "/", lowercased, with any leading
 *  routing marker (e.g. the "~" in "~anthropic/…") and stray punctuation
 *  stripped so it matches a known provider. */
function providerSlug(modelId: string): string {
  const id = (modelId ?? "").trim().toLowerCase();
  const base = id.includes("/") ? id.slice(0, id.indexOf("/")) : id;
  return base.replace(/^[^a-z0-9]+/, "");
}

/** Stable per-slug hue for the monogram-chip fallback. */
function hueFromSlug(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) % 360;
  return h;
}

export function ProviderLogo({
  modelId,
  className,
}: {
  modelId: string;
  className?: string;
}) {
  const slug = providerSlug(modelId);
  const provider = resolveProvider(slug);

  if (provider) {
    return (
      <span
        data-provider={provider}
        className={cn("inline-flex size-5 shrink-0 items-center justify-center", className)}
        aria-hidden
      >
        {/* Plain <img>: local static SVG, no script execution, no next/image
            SVG allowlisting needed. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/brands/${provider}.svg`}
          alt={PROVIDER_NAME[provider]}
          width={20}
          height={20}
          loading="lazy"
          className="size-full object-contain"
        />
      </span>
    );
  }

  // Unknown provider → monogram chip with a stable, muted tint.
  const initial = (slug.replace(/[^a-z0-9]/g, "")[0] ?? "?").toUpperCase();
  const hue = hueFromSlug(slug || "?");

  return (
    <span
      data-provider="unknown"
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded-md text-[10px] font-semibold uppercase",
        className,
      )}
      style={{
        backgroundColor: `hsl(${hue} 55% 50% / 0.16)`,
        color: `hsl(${hue} 60% 38%)`,
      }}
      aria-hidden
    >
      {initial}
    </span>
  );
}

export default ProviderLogo;
