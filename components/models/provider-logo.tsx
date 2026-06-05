"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Brand logos for AI model ids.
 *
 * The provider is derived from the slug before the first "/" in an OpenRouter
 * model id (e.g. "openai/gpt-4o" → openai), with any leading routing marker
 * (a "~" alias prefix) stripped. Resolution order:
 *   1. a bundled brand mark from `public/brands/<provider>.svg` (sourced from
 *      lobehub/icons — crisp, offline, private; covers the common providers);
 *   2. logo.dev by domain, when `NEXT_PUBLIC_LOGODEV_TOKEN` is set, to cover the
 *      long tail (and general brands like Supabase) without bundling every icon;
 *   3. a tasteful monogram chip.
 * Logos load as plain <img>, so SVGs never execute script and a failed/blocked
 * load falls through to the monogram.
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

// ── logo.dev (optional, token-gated) ─────────────────────────────────────────
// Publishable token (client-safe by design) — when set, the long tail of
// providers gets a real logo from logo.dev instead of a monogram. Unset → the
// component behaves exactly as before (bundled SVGs + monogram).
const LOGODEV_TOKEN = process.env.NEXT_PUBLIC_LOGODEV_TOKEN;

/** Known domains for unbundled providers; everything else guesses "<slug>.com". */
const PROVIDER_DOMAIN: Record<string, string> = {
  nvidia: "nvidia.com",
  microsoft: "microsoft.com",
  amazon: "amazon.com",
  nousresearch: "nousresearch.com",
  inflection: "inflection.ai",
  ai21: "ai21.com",
  databricks: "databricks.com",
  together: "together.ai",
  fireworks: "fireworks.ai",
  groq: "groq.com",
  liquid: "liquid.ai",
  supabase: "supabase.com",
};

function guessDomain(slug: string): string {
  return PROVIDER_DOMAIN[slug] ?? `${slug.replace(/[^a-z0-9-]/g, "")}.com`;
}

/** logo.dev image URL; `fallback=404` so a miss errors → our monogram (not
 *  logo.dev's own generated letter mark, to keep one consistent fallback). */
function logoDevSrc(domain: string): string {
  return `https://img.logo.dev/${domain}?token=${LOGODEV_TOKEN}&size=64&format=png&fallback=404`;
}

export function ProviderLogo({ modelId, className }: { modelId: string; className?: string }) {
  const slug = providerSlug(modelId);
  const provider = resolveProvider(slug);

  // Track which src failed (rather than a bare boolean) so changing model id /
  // src recomputes cleanly without a setState-in-effect.
  const [erroredSrc, setErroredSrc] = React.useState<string | null>(null);

  let src: string | null = null;
  let alt = slug;
  if (provider) {
    src = `/brands/${provider}.svg`;
    alt = PROVIDER_NAME[provider];
  } else if (LOGODEV_TOKEN) {
    src = logoDevSrc(guessDomain(slug));
  }

  if (src && erroredSrc !== src) {
    return (
      <span
        data-provider={provider ?? "logodev"}
        className={cn("inline-flex size-5 shrink-0 items-center justify-center", className)}
        aria-hidden
      >
        {/* Plain <img>: static SVG or a remote logo.dev raster — never executes
            script; a failed load falls through to the monogram below. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          width={20}
          height={20}
          loading="lazy"
          onError={() => setErroredSrc(src)}
          className="size-full object-contain"
        />
      </span>
    );
  }

  // Unknown provider (or a failed/blocked logo) → monogram chip with a stable,
  // muted tint.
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
