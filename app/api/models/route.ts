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
  /** Both prompt + completion priced at $0 — OpenRouter's free tier. */
  isFree: boolean;
};

type OpenRouterModel = {
  id?: string;
  name?: string;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
  supported_parameters?: string[];
};

/** GET /api/models — normalized OpenRouter catalog for the picker UIs. */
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
        const promptPerM = Number.isFinite(prompt) ? prompt * 1e6 : null;
        const completionPerM = Number.isFinite(completion) ? completion * 1e6 : null;
        return {
          id: m.id,
          name: m.name ?? m.id,
          contextLength: typeof m.context_length === "number" ? m.context_length : null,
          promptPerM,
          completionPerM,
          supportsTools: m.supported_parameters?.includes("tools") ?? false,
          // Free tier: OpenRouter prices both sides at exactly $0 (often a ":free" id).
          isFree: promptPerM === 0 && completionPerM === 0,
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id));

    return NextResponse.json({ models });
  } catch (err) {
    // Degrade: never throw — the picker shows config defaults instead.
    return NextResponse.json({
      models: [] as ModelRow[],
      error: err instanceof Error ? err.message : "fetch_failed",
    });
  }
}
