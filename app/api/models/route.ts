import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** A normalized model row for the picker UI. */
export type ModelRow = {
  id: string;
  name: string;
  contextLength: number | null;
  /** USD per 1M prompt tokens (OpenRouter prices are per-token strings). */
  promptPerM: number | null;
  /** USD per 1M completion tokens. */
  completionPerM: number | null;
  supportsTools: boolean;
};

export type ModelPresets = {
  cheap: string | null;
  balanced: string | null;
  best: string | null;
};

type OpenRouterModel = {
  id?: string;
  name?: string;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
  supported_parameters?: string[];
};

/** Blended cost ($/1M) used to rank: ~1 prompt token per 3 completion tokens. */
function blended(row: ModelRow): number {
  const p = row.promptPerM ?? Infinity;
  const c = row.completionPerM ?? Infinity;
  if (!Number.isFinite(p) && !Number.isFinite(c)) return Infinity;
  return (Number.isFinite(p) ? p : c) * 0.75 + (Number.isFinite(c) ? c : p) * 0.25;
}

function derivePresets(models: ModelRow[]): ModelPresets {
  // Only consider priced, tool-capable, real (non-free, non-preview) models.
  const priced = models
    .filter((m) => m.promptPerM != null && m.completionPerM != null)
    .filter((m) => blended(m) > 0); // skip $0 "free" tiers for stable presets
  if (priced.length === 0) {
    return { cheap: null, balanced: null, best: null };
  }

  const byCost = [...priced].sort((a, b) => blended(a) - blended(b));
  const cheapest = byCost[0];
  const median = byCost[Math.floor(byCost.length / 2)];

  // "Best": a high-cost, tool-capable, large-context flagship.
  const flagshipPool = byCost.filter((m) => m.supportsTools);
  const pool = flagshipPool.length ? flagshipPool : byCost;
  const flagship = [...pool].sort((a, b) => {
    const ctx = (b.contextLength ?? 0) - (a.contextLength ?? 0);
    if (ctx !== 0) return ctx;
    return blended(b) - blended(a);
  })[0];

  return {
    cheap: cheapest?.id ?? null,
    balanced: median?.id ?? null,
    best: flagship?.id ?? null,
  };
}

/** GET /api/models — normalized OpenRouter catalog + derived presets. */
export async function GET() {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      next: { revalidate: 3600 },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`OpenRouter responded ${res.status}`);

    const json = (await res.json()) as { data?: OpenRouterModel[] };
    const raw = Array.isArray(json.data) ? json.data : [];

    const models: ModelRow[] = raw
      .filter((m): m is OpenRouterModel & { id: string } => typeof m.id === "string")
      .map((m) => {
        const promptStr = m.pricing?.prompt;
        const completionStr = m.pricing?.completion;
        const prompt = promptStr != null ? Number(promptStr) : NaN;
        const completion = completionStr != null ? Number(completionStr) : NaN;
        return {
          id: m.id,
          name: m.name ?? m.id,
          contextLength: typeof m.context_length === "number" ? m.context_length : null,
          promptPerM: Number.isFinite(prompt) ? prompt * 1e6 : null,
          completionPerM: Number.isFinite(completion) ? completion * 1e6 : null,
          supportsTools: m.supported_parameters?.includes("tools") ?? false,
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id));

    return NextResponse.json({ models, presets: derivePresets(models) });
  } catch (err) {
    // Degrade: never throw — the picker shows config defaults instead.
    return NextResponse.json({
      models: [] as ModelRow[],
      presets: { cheap: null, balanced: null, best: null } as ModelPresets,
      error: err instanceof Error ? err.message : "fetch_failed",
    });
  }
}
