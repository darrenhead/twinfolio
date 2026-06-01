// ─────────────────────────────────────────────────────────────────────────────
// Shared types for the owner self-interview (text + Gemini Live voice).
// Used by the API routes, the client live-session, and the cost engine.
// ─────────────────────────────────────────────────────────────────────────────

export type InterviewMode = "text" | "voice";

export type TranscriptRole = "twin" | "you";

/** Imperative handle a panel (voice/text) exposes so the parent header's
 *  "End & review" button can finish the session from outside the panel. */
export type InterviewPanelHandle = { end: () => void };

/** One finalized line of the interview transcript. */
export type TranscriptEntry = {
  role: TranscriptRole;
  text: string;
  /** ms epoch when finalized (client clock). */
  at: number;
};

/** A `{ modality, tokenCount }` row from Gemini usageMetadata. */
export type ModalityTokens = { modality: string; tokenCount: number };

/**
 * The subset of Gemini Live `usageMetadata` we cost from. It is CUMULATIVE for
 * the session — keep the latest message, never sum across messages.
 */
export type LiveUsage = {
  promptTokenCount?: number;
  responseTokenCount?: number;
  totalTokenCount?: number;
  promptTokensDetails?: ModalityTokens[];
  responseTokensDetails?: ModalityTokens[];
};

/** One line item in a cost breakdown. */
export type CostLine = {
  label: string;
  tokens: number;
  /** USD for this line. */
  usd: number;
};

export type CostBreakdown = {
  lines: CostLine[];
  totalUsd: number;
};

/** Response of `POST /api/interview/token` (ephemeral Live auth). */
export type EphemeralTokenResponse = {
  /** The ephemeral token name — used as the apiKey on a browser v1alpha client. */
  token: string;
  model: string;
  voiceName: string;
  /** BCP-47 spoken language locked into the token ("" = model default/English). */
  language: string;
  /** ISO expiry of the token. */
  expiresAt: string;
};

/** Request body for `POST /api/interview/save`. */
export type SaveRequest = {
  transcript: TranscriptEntry[];
  /** Optional title hint for the distilled corpus file. */
  title?: string;
  mode?: InterviewMode;
  /** BCP-47 language the interview was conducted in ("" = auto-detect/English). */
  language?: string;
};

/** Response of `POST /api/interview/save` (distil → corpus → index). */
export type SaveResult = {
  ok: boolean;
  /** Repo-relative path of the distilled file, when written. */
  file?: string;
  /** Whether the file was indexed into the File Search store. */
  indexed?: boolean;
  storeName?: string;
  /** True if an existing store was reused (vs a new one created). */
  reused?: boolean;
  distilledChars?: number;
  /** Estimated tokens embedded at index time. */
  enrichmentTokens?: number;
  /** Estimated USD to embed+index the distilled notes. */
  enrichmentUsd?: number;
  /** The distilled markdown (so the client can offer a download even in prod). */
  markdown?: string;
  note?: string;
  error?: string;
};
