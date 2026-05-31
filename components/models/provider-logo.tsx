"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Brand-style provider glyphs for AI model ids.
 *
 * The provider is derived from the slug before the first "/" in an OpenRouter
 * model id (e.g. "openai/gpt-4o" → openai). Each known provider renders a
 * small, simplified, currentColor-friendly inline SVG; unknown providers fall
 * back to a tasteful monogram chip. Self-contained — no network, no new deps.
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
  | "perplexity";

/** Map the raw slug (lowercased) to a canonical provider key. */
function resolveProvider(slug: string): ProviderKey | null {
  switch (slug) {
    case "openai":
      return "openai";
    case "anthropic":
      return "anthropic";
    case "google":
    case "google-vertex":
    case "googleai":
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
    case "alibaba":
      return "qwen";
    case "perplexity":
      return "perplexity";
    default:
      return null;
  }
}

/** Extract the provider slug from a model id (part before the first "/"). */
function providerSlug(modelId: string): string {
  const id = (modelId ?? "").trim().toLowerCase();
  const slash = id.indexOf("/");
  return slash >= 0 ? id.slice(0, slash) : id;
}

const svgBase = "size-full";

/** Simplified, recognizable brand glyphs. All use currentColor by default. */
const GLYPHS: Record<ProviderKey, React.ReactNode> = {
  // OpenAI — interlocking knot, drawn as a stylized flower.
  openai: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M21.55 10.07a5.42 5.42 0 0 0-.47-4.46 5.5 5.5 0 0 0-5.92-2.63A5.42 5.42 0 0 0 11.07 1 5.5 5.5 0 0 0 5.84 4.8a5.42 5.42 0 0 0-3.62 2.63 5.5 5.5 0 0 0 .68 6.45 5.42 5.42 0 0 0 .47 4.46 5.5 5.5 0 0 0 5.92 2.63A5.42 5.42 0 0 0 12.93 23a5.5 5.5 0 0 0 5.24-3.8 5.42 5.42 0 0 0 3.62-2.63 5.5 5.5 0 0 0-.68-6.45 5.46 5.46 0 0 0 .44-.05Zm-8.2 11.46a4.08 4.08 0 0 1-2.62-.95l.13-.07 4.36-2.52a.71.71 0 0 0 .36-.62v-6.15l1.84 1.07v5.09a4.1 4.1 0 0 1-4.07 4.15Zm-8.8-3.76a4.07 4.07 0 0 1-.49-2.74l.13.08 4.36 2.52a.71.71 0 0 0 .72 0l5.33-3.08v2.13a.07.07 0 0 1 0 .06l-4.41 2.55a4.1 4.1 0 0 1-5.6-1.5ZM3.4 8.6a4.08 4.08 0 0 1 2.13-1.79v5.18a.7.7 0 0 0 .36.62l5.32 3.07-1.84 1.06-4.36-2.52A4.1 4.1 0 0 1 3.4 8.6Zm15.13 3.52-5.33-3.08 1.84-1.06 4.36 2.52a4.1 4.1 0 0 1-.63 7.4v-5.17a.71.71 0 0 0-.24-.61Zm1.83-2.76-.13-.08-4.35-2.53a.71.71 0 0 0-.72 0L9.65 7.83V5.7a.07.07 0 0 1 0-.06l4.41-2.55a4.1 4.1 0 0 1 6.09 4.25Zm-11.55 3.8-1.84-1.07V7a4.1 4.1 0 0 1 6.72-3.15l-.13.07L9.93 6.44a.71.71 0 0 0-.36.62Zm1-2.16L12 9.39l2.39 1.38v2.76L12 14.91l-2.39-1.38Z" />
    </svg>
  ),
  // Anthropic — the burst / starburst mark.
  anthropic: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M14.39 3.5h-3.2L16.9 20.5h3.2L14.39 3.5Zm-7.3 0L1.4 20.5h3.26l1.16-3.2h5.97l1.16 3.2h3.26L9.9 3.5H7.09Zm-.46 11 1.93-5.32 1.93 5.32H6.63Z" />
    </svg>
  ),
  // Google — the four-color "G" simplified into a single-tone ring with a bar.
  google: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M12 4.5a7.5 7.5 0 1 0 7.27 9.36.75.75 0 0 0-.73-.93h-6.04a.75.75 0 0 0-.75.75v1.4c0 .41.34.75.75.75h3.2A4.51 4.51 0 0 1 7.5 12 4.5 4.5 0 0 1 12 7.5c1.1 0 2.1.4 2.88 1.05a.75.75 0 0 0 1-.03l1.03-1.03a.75.75 0 0 0-.03-1.1A7.47 7.47 0 0 0 12 4.5Z" />
    </svg>
  ),
  // Meta — the infinity / looping ribbon.
  meta: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M6.2 6.5C4 6.5 2.5 8.7 2.5 12s1.5 5.5 3.6 5.5c1.6 0 2.7-1 4-3.2.3-.5.6-1 .9-1.6.5.9.9 1.6 1.2 2 1.3 1.9 2.4 2.8 3.9 2.8 2.2 0 3.4-2.2 3.4-5.6 0-3.5-1.5-5.4-3.7-5.4-1.5 0-2.7 1.1-4 3.2l-.5.9-.6-1C9.4 7.5 8 6.5 6.2 6.5Zm0 2c.9 0 1.7.7 2.9 2.6l.5.9-.7 1.3c-1.1 2-1.8 2.7-2.6 2.7-.9 0-1.5-1.2-1.5-3.5 0-2.5.6-4 1.4-4Zm11.6 0c.9 0 1.5 1.3 1.5 3.4 0 2.4-.6 3.6-1.4 3.6-.8 0-1.5-.8-2.7-2.7l-.6-1 .6-1.1c1.1-1.9 1.8-2.2 2.6-2.2Z" />
    </svg>
  ),
  // Mistral — the stacked-bars windmill, simplified to a tidy block grid.
  mistral: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M3 4h3v3H3V4Zm12 0h3v3h-3V4ZM3 7h3v3H3V7Zm6 0h3v3H9V7Zm6 0h3v3h-3V7ZM3 10h18v3H3v-3Zm0 3h3v3H3v-3Zm12 0h3v3h-3v-3ZM3 16h3v3H3v-3Zm6 0h3v3H9v-3Zm6 0h3v3h-3v-3Z" />
    </svg>
  ),
  // xAI — the angular "X".
  xai: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M3.5 3.5h3.8l4.7 6.6 4.7-6.6h3.8l-6.6 9.2 6.6 7.8h-3.8L12 14.6 6.3 20.5H2.5l6.9-7.8L3.5 3.5Z" />
    </svg>
  ),
  // DeepSeek — a stylized whale curve.
  deepseek: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M20.5 6.2c-.4-.2-.7.1-1 .4-.6.6-1.2 1.2-2.1 1.3-1.3.2-2.5-.3-3.7-.8-1.6-.7-3.2-1.2-5-1-1.9.2-3.5 1-4.7 2.5-1.4 1.8-1.7 3.9-1 6 .7 2.2 2.2 3.7 4.3 4.6 2.4 1 4.8.9 7.1-.3 2-1 3.3-2.7 3.9-4.9.3-1 .4-2 .3-3 .5-.3 1-.6 1.3-1.1.4-.6.6-1.2.6-1.9 0-.5-.2-.9-.6-1.1l-.7-.2.2.6c.1.4 0 .7-.2 1.1Zm-7 9.6c-.6.4-1.3.6-2 .6-1.6 0-2.9-1.3-2.9-2.9 0-.5.1-1 .4-1.4l.4.7c.3.5.8.8 1.4.8.6 0 1.1-.3 1.4-.8.3.5.5 1.1.5 1.7 0 .5-.2 1-.6 1.3l-.9.2c0 .1.2-.1.9-.2Zm.6-4.6a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8Z" />
    </svg>
  ),
  // Cohere — concentric arcs forming a stylized "C".
  cohere: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M9.3 13.2c.5 0 1.5 0 3-.6 1.7-.7 5.1-2 7.6-3.3.7-.4 1.3-.9 1.6-1.6a3.5 3.5 0 0 0-3.2-5h-7A6.4 6.4 0 0 0 4.9 9a6.4 6.4 0 0 0 4.4 4.2Zm.9 2.4a3.6 3.6 0 0 0-2 .8l-1.8 1.5c-1 .8-1.3 2.3-.7 3.5a3 3 0 0 0 2.7 1.6c.7 0 1.4-.3 2-.8l1.8-1.5c1-.8 1.3-2.3.7-3.5a3 3 0 0 0-2.7-1.6Zm-7-2A3.1 3.1 0 0 0 .1 16.7a3.1 3.1 0 0 0 3.1 3.1 3.1 3.1 0 0 0 3.1-3.1 3.1 3.1 0 0 0-3.1-3.1Z" />
    </svg>
  ),
  // Qwen / Alibaba — overlapping chevrons.
  qwen: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M8.7 3.5 3 13.4l2.8 4.9h5.7l-2.5-4.3 2.8-4.9-3.1-5.6Zm6.6 0-2.6 4.6 2.9 5-2.5 4.3h5.7l2.8-4.9-6.3-9Z" />
    </svg>
  ),
  // Perplexity — a stylized splayed "P" / spinner.
  perplexity: (
    <svg viewBox="0 0 24 24" className={svgBase} fill="currentColor" aria-hidden>
      <path d="M12 2.5 4.5 8v3.2L3 12.3v6.4l3 .9V22l6-4.4L18 22v-2.4l3-.9v-6.4l-1.5-1.1V8L12 2.5Zm0 2.3 5 3.7H7l5-3.7Zm-6.5 5.4h5.8v6.9l-3.3 2.4v-2.2l-2.5-1.8v-5.3Zm7.2 0h5.8v5.3L15 17.8v2.2l-3.3-2.4v-6.9Z" />
    </svg>
  ),
};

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
        className={cn(
          "inline-flex size-5 shrink-0 items-center justify-center text-foreground/80",
          className,
        )}
        aria-hidden
      >
        {GLYPHS[provider]}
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
