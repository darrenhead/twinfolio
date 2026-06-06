// ─────────────────────────────────────────────────────────────────────────────
// Editable pricing + cost engine for the interview feature.
//
// Gemini Live bills audio tokens FAR higher than text (audio output is the
// dominant cost), so session cost is computed per-modality from usageMetadata —
// never a single blended rate. File Search storage + query-time embeddings are
// free; you only pay to INDEX (embed) the distilled notes once.
//
// Rates churn (especially preview model ids) — update LIVE_RATES / the embedding
// rate here and bump RATES_LAST_VERIFIED. Source:
//   https://ai.google.dev/gemini-api/docs/pricing
// ─────────────────────────────────────────────────────────────────────────────
import type { CostBreakdown, CostLine, LiveUsage, ModalityTokens } from "@/lib/interview/types";

/** When these rates were last checked against ai.google.dev/gemini-api/docs/pricing. */
export const RATES_LAST_VERIFIED = "2026-06-01";

/** USD per 1,000,000 tokens, by modality, for a Gemini Live model. */
export type LiveRateCard = {
  textInputPerM: number;
  audioInputPerM: number;
  imageVideoInputPerM: number;
  textOutputPerM: number;
  audioOutputPerM: number;
};

/**
 * Gemini Live rate table (USD per 1M tokens). Keyed by model id. Audio out is
 * the headline cost at $12/1M across the family.
 */
export const LIVE_RATES: Record<string, LiveRateCard> = {
  // Native-audio, current default — confirmed in the installed @google/genai types.
  "gemini-2.5-flash-native-audio-preview-12-2025": {
    textInputPerM: 0.5,
    audioInputPerM: 3.0,
    imageVideoInputPerM: 3.0,
    textOutputPerM: 2.0,
    audioOutputPerM: 12.0,
  },
  // Half-cascade alternative (more robust with tools).
  "gemini-live-2.5-flash-preview": {
    textInputPerM: 0.5,
    audioInputPerM: 3.0,
    imageVideoInputPerM: 3.0,
    textOutputPerM: 2.0,
    audioOutputPerM: 12.0,
  },
  // Newer-gen preview (rates/id most volatile — verify before relying on it).
  "gemini-3.1-flash-live-preview": {
    textInputPerM: 0.75,
    audioInputPerM: 3.0,
    imageVideoInputPerM: 1.0,
    textOutputPerM: 4.5,
    audioOutputPerM: 12.0,
  },
};

/** Used when a model id isn't in LIVE_RATES (current-gen 3.1 Flash Live rates). */
export const DEFAULT_LIVE_RATE: LiveRateCard = {
  textInputPerM: 0.75,
  audioInputPerM: 3.0,
  imageVideoInputPerM: 1.0,
  textOutputPerM: 4.5,
  audioOutputPerM: 12.0,
};

/** File Search indexing embedding model + rate. Storage & query embeddings are free. */
export const EMBEDDING_MODEL = "gemini-embedding-2";
export const EMBEDDING_INDEX_PER_M = 0.2; // USD per 1M text tokens at index time

/** ~32 tokens per second of audio — a pre-session per-minute estimate only. */
export const AUDIO_TOKENS_PER_SEC = 32;

export function liveRateCard(modelId: string): LiveRateCard {
  return LIVE_RATES[modelId] ?? DEFAULT_LIVE_RATE;
}

function sumModality(details: ModalityTokens[] | undefined, modality: string): number {
  if (!details) return 0;
  return details
    .filter((d) => (d.modality ?? "").toUpperCase() === modality)
    .reduce((sum, d) => sum + (d.tokenCount ?? 0), 0);
}

const usd = (tokens: number, perM: number) => (tokens / 1_000_000) * perM;

/**
 * Cost a Gemini Live session from its (cumulative) usageMetadata, split by
 * modality. Pass the LATEST usageMetadata — it is cumulative; summing every
 * interim message double-counts. Lines with zero tokens are dropped.
 *
 * NOTE: this "keep the latest snapshot, never sum" model relies on Live API
 * usageMetadata being cumulative per session (true as of RATES_LAST_VERIFIED but
 * not enforced by the SDK types). If Google ever switched to per-turn deltas,
 * this would under-count — revisit alongside the rate table.
 */
export function liveSessionCost(
  usage: LiveUsage | null | undefined,
  modelId: string,
): CostBreakdown {
  const rate = liveRateCard(modelId);
  const inAudio = sumModality(usage?.promptTokensDetails, "AUDIO");
  const inText = sumModality(usage?.promptTokensDetails, "TEXT");
  const inVisual =
    sumModality(usage?.promptTokensDetails, "VIDEO") + sumModality(usage?.promptTokensDetails, "IMAGE");
  const outAudio = sumModality(usage?.responseTokensDetails, "AUDIO");
  const outText = sumModality(usage?.responseTokensDetails, "TEXT");

  let lines: CostLine[] = [
    { label: "Audio out (twin's voice)", tokens: outAudio, usd: usd(outAudio, rate.audioOutputPerM) },
    { label: "Audio in (your mic)", tokens: inAudio, usd: usd(inAudio, rate.audioInputPerM) },
    { label: "Text out (captions)", tokens: outText, usd: usd(outText, rate.textOutputPerM) },
    { label: "Text in", tokens: inText, usd: usd(inText, rate.textInputPerM) },
    { label: "Image/video in", tokens: inVisual, usd: usd(inVisual, rate.imageVideoInputPerM) },
  ];

  // Fallback: no per-modality details but totals exist → bill at audio rates
  // (worst-case, honest — voice sessions are audio-dominated).
  const detailRows =
    (usage?.promptTokensDetails?.length ?? 0) + (usage?.responseTokensDetails?.length ?? 0);
  if (detailRows === 0 && usage) {
    const pIn = usage.promptTokenCount ?? 0;
    const pOut = usage.responseTokenCount ?? 0;
    lines = [
      { label: "Output (est. audio)", tokens: pOut, usd: usd(pOut, rate.audioOutputPerM) },
      { label: "Input (est. audio)", tokens: pIn, usd: usd(pIn, rate.audioInputPerM) },
    ];
  }

  const visible = lines.filter((l) => l.tokens > 0);
  const totalUsd = visible.reduce((s, l) => s + l.usd, 0);
  return { lines: visible, totalUsd };
}

/** Rough text token estimate from a character count (~4 chars/token). */
export function estTokensFromChars(chars: number): number {
  return Math.ceil(Math.max(0, chars) / 4);
}

/**
 * One-time cost to embed+index distilled text into File Search. (Storage and
 * query-time embeddings are free; this is the only File Search charge.)
 */
export function enrichmentCost(distilledChars: number): { tokens: number; usd: number } {
  const tokens = estTokensFromChars(distilledChars);
  return { tokens, usd: usd(tokens, EMBEDDING_INDEX_PER_M) };
}

/** A next-intl formatter (`useFormatter()`), used to render currency in the
 *  active locale. Type-only import — no runtime coupling. */
type MoneyFormatter = ReturnType<typeof import("next-intl").useFormatter>;

/**
 * Format a USD amount, keeping sub-cent precision for the tiny figures here.
 * Pass a next-intl formatter (`useFormatter()`) to localize the symbol +
 * separators (e.g. "US$ 0,05"); without one it falls back to a plain `$`.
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
      : `$${v.toFixed(frac)}`;
  if (!Number.isFinite(n) || n <= 0) return usd(0, 2);
  // A real-but-tiny charge that would round to zero — show a floor instead.
  if (n < 0.00005) return `< ${usd(0.0001, 4)}`;
  if (n < 0.01) return usd(n, 4);
  if (n < 1) return usd(n, 3);
  return usd(n, 2);
}
