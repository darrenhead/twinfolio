// ─────────────────────────────────────────────────────────────────────────────
// Onboarding draft autosave — sessionStorage only.
//
// The wizard is seven steps long and embeds a multi-minute interview, yet the
// whole draft lives in React state until the Review save. A refresh, a closed
// tab, or a back-swipe used to throw it all away. These helpers mirror the
// working draft (+ current step + chosen theme) into sessionStorage so a hard
// reload restores where the owner left off, and clear it once the draft is
// safely on disk (Review save / Go-live finish) or abandoned (skip-to-demo).
//
// Everything degrades: blocked storage, quota, corrupt JSON, or a stale shape
// from an older build (the key is versioned) all silently fall back to a fresh
// start. SSR-safe — every entry point guards on `typeof window`.
// ─────────────────────────────────────────────────────────────────────────────
import { twinfolioConfigSchema, type TwinfolioConfig } from "@/lib/config/schema";
import { themePayloadSchema, type ThemePayload } from "@/lib/theme/schema";
import type { StepId } from "./types";

/** Versioned so a future draft-shape change never resurrects an old snapshot. */
export const ONBOARDING_DRAFT_KEY = "tw-onboarding-draft-v1";

export type StoredOnboardingDraft = {
  draft: TwinfolioConfig;
  stepId: StepId;
  themePayload: ThemePayload | null;
};

/** Read + validate the stored snapshot. Returns null on anything suspect —
 *  missing, corrupt JSON, or a draft that no longer passes the config schema
 *  (the wizard then just starts fresh, never crashes). The caller still
 *  validates `stepId` against its own step list. */
export function loadStoredDraft(): StoredOnboardingDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      draft?: unknown;
      stepId?: unknown;
      themePayload?: unknown;
    } | null;
    if (!parsed || typeof parsed !== "object") return null;
    const draft = twinfolioConfigSchema.safeParse(parsed.draft);
    if (!draft.success) return null;
    const theme = themePayloadSchema.safeParse(parsed.themePayload);
    return {
      draft: draft.data,
      stepId: (typeof parsed.stepId === "string" ? parsed.stepId : "identity") as StepId,
      themePayload: theme.success ? theme.data : null,
    };
  } catch {
    return null;
  }
}

/** Persist the snapshot. Best-effort — quota/blocked storage is ignored. */
export function storeDraft(snapshot: StoredOnboardingDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(snapshot));
  } catch {
    // Losing autosave is acceptable; breaking the wizard is not.
  }
}

/** Drop the snapshot (after a successful save, or when skipping setup). */
export function clearStoredDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // Ignore — worst case the next mount restores an already-saved draft.
  }
}
