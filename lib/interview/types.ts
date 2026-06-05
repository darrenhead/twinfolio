// ─────────────────────────────────────────────────────────────────────────────
// Shared types for the owner self-interview (text + Gemini Live voice).
// Used by the API routes, the client live-session, and the cost engine.
// ─────────────────────────────────────────────────────────────────────────────

export type InterviewMode = "text" | "voice";

export type TranscriptRole = "twin" | "you";

/** Name of the function the interviewer twin calls to end the voice session itself. */
export const END_INTERVIEW_TOOL_NAME = "end_interview";

/** Name of the function the twin calls to fetch + read a URL the owner shares. */
export const READ_URL_TOOL_NAME = "read_url";

/**
 * Function-calling tool that lets the voice twin END the interview on its own —
 * after a warm sign-off, once the owner says they're done or asks to stop — so
 * they don't have to reach for a button. Shared by the Live ephemeral-token
 * constraints (server) and the browser Live connect config: the token locks the
 * session shape, so both sides MUST declare the same tool.
 */
export const END_INTERVIEW_TOOL = {
  functionDeclarations: [
    {
      name: END_INTERVIEW_TOOL_NAME,
      description:
        "End the interview now and take the owner to the review screen. Call this ONLY after the owner has said they're done (or clearly agreed to wrap up) AND you've given a brief, warm spoken sign-off. Never call it mid-thought, to dodge a question, or without their agreement.",
    },
  ],
};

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

/**
 * Where a saved interview should land in the corpus. `profile` = the canonical
 * about-me doc; `project` = an existing project's notes (`project-<slug>.md`);
 * `new-project` = scaffold a new project (corpus file + config record).
 */
export type RouteTarget =
  | { kind: "profile" }
  | { kind: "project"; slug: string }
  | { kind: "new-project"; name: string };

/** A project the interview could be routed to (for the review-screen selector). */
export type RouteProject = { slug: string; name: string };

/**
 * A project the interview is scoped to (from `/interview?project=<slug>`). When
 * set, the interviewer prompt focuses on this one project and the save target is
 * pre-selected to it (classification is skipped). Flows from the interview page
 * → InterviewExperience → the panels → the token/turn/save routes. The slug is
 * validated against config.projects before it reaches the prompt or the save.
 */
export type ProjectScope = { slug: string; name: string };

/** Editable identity fields an interview can inform (the bridge to config). */
export type ProfileField = "role" | "shortBio";

/** A proposed update to a structured identity field, surfaced for confirmation. */
export type ProfileSuggestion = {
  field: ProfileField;
  /** Human label, e.g. "Role". */
  label: string;
  /** What it is now. */
  current: string;
  /** What the interview suggests it become. */
  suggested: string;
};

/** Response of `POST /api/interview/save` with `{ dryRun: true }` — classify only,
 *  no distill and no write: the review screen uses it to preselect a target and
 *  surface optional identity updates. */
export type RoutePlan = {
  ok: true;
  /** The model's (or default) best-guess destination. */
  suggestion: RouteTarget;
  /** Existing projects, so the selector can offer them. */
  projects: RouteProject[];
  /** Optional, reviewable updates to identity fields (role, bio). */
  profileSuggestions: ProfileSuggestion[];
};

/** Request body for `POST /api/interview/save`. */
export type SaveRequest = {
  transcript: TranscriptEntry[];
  /** Optional title hint for the distilled corpus file. */
  title?: string;
  mode?: InterviewMode;
  /** BCP-47 language the interview was conducted in ("" = auto-detect/English). */
  language?: string;
  /** Classify-only: skip distill + write, just return a {@link RoutePlan}. */
  dryRun?: boolean;
  /** Where to save (from the review-screen selector). Defaults to profile. */
  target?: RouteTarget;
  /** Approved identity updates to apply to config alongside the corpus save. */
  applyProfile?: { role?: string; shortBio?: string };
  /** Pre-set project scope (from a project-scoped interview, e.g.
   *  `/interview?project=<slug>`). When present and valid, the server pre-sets
   *  the save target to that project and skips classification. Validated against
   *  config.projects server-side; an unknown slug is ignored (classify path). */
  projectScope?: { slug?: string; name?: string };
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
