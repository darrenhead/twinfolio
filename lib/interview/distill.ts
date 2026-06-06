// ─────────────────────────────────────────────────────────────────────────────
// Distil an interview transcript into durable, first-person markdown corpus notes.
//
// With an OpenRouter key the default brain rewrites the transcript per the distil
// system prompt. Without one (demo mode), we synthesize a deterministic markdown
// doc straight from the owner's answers — so the save flow always produces usable
// notes and never hard-depends on a paid model being configured.
// ─────────────────────────────────────────────────────────────────────────────
import { generateText } from "ai";

import {
  MAX_OUTPUT_TOKENS,
  getChatModel,
  hasOpenRouter,
  openrouterProviderOptions,
} from "@/lib/ai/openrouter";
import {
  buildDistillSystemPrompt,
  buildProfileMergeSystemPrompt,
  buildProfileSuggestSystemPrompt,
  buildRoutingSystemPrompt,
  transcriptToText,
} from "@/lib/interview/prompts";
import type {
  ProfileSuggestion,
  RouteProject,
  RouteTarget,
  TranscriptEntry,
} from "@/lib/interview/types";

/**
 * Strip a single pair of leading/trailing triple-backtick code fences the model
 * may wrap markdown output in (e.g. ```markdown … ``` or ``` … ```). Only the
 * outermost fence is removed; fenced code blocks INSIDE the document are kept.
 */
function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith("```")) return trimmed;

  // Drop the opening fence line (``` optionally followed by a language tag).
  const withoutOpen = trimmed.replace(/^```[^\n]*\n?/, "");
  // Drop a trailing fence if present.
  const withoutClose = withoutOpen.replace(/\n?```\s*$/, "");
  return withoutClose.trim();
}

/**
 * Build deterministic first-person markdown directly from the transcript. Used
 * as the demo-mode fallback (no OpenRouter key) and as a safety net whenever the
 * model returns empty output — so the save flow always yields usable notes.
 *
 * The owner's answers become paragraphs under a single H1; the interviewer's
 * questions are dropped (they're prompts, not the owner's knowledge).
 */
function fallbackMarkdown(transcript: TranscriptEntry[]): string {
  const answers = transcript
    .filter((t) => t.role === "you" && t.text && t.text.trim().length > 0)
    .map((t) => t.text.trim());

  const body = answers.length > 0 ? answers.join("\n\n") : "_No answers were captured in this session._";
  return `# Interview Notes\n\n${body}\n`;
}

/**
 * Turn an interview transcript into durable, first-person markdown corpus notes.
 *
 * - With an OpenRouter key: the default brain rewrites the transcript using
 *   `buildDistillSystemPrompt()`, and any wrapping code fences are stripped.
 * - Without a key (demo mode), or if the model returns empty output: falls back
 *   to a deterministic doc assembled from the owner's answers.
 *
 * Never throws on empty/blank model output — it falls back instead.
 *
 * @param transcript The finalized interview transcript (twin + owner turns).
 * @param opts.languageName Human language the interview was conducted in (e.g.
 *   "Japanese (日本語)"); the notes are written in it. Omit/empty → the model
 *   keeps whatever language the transcript is in.
 * @returns The distilled markdown document.
 */
export async function distillTranscript(
  transcript: TranscriptEntry[],
  opts?: { languageName?: string },
): Promise<{ markdown: string }> {
  if (!hasOpenRouter()) {
    return { markdown: fallbackMarkdown(transcript) };
  }

  try {
    const { text } = await generateText({
      model: getChatModel(),
      system: buildDistillSystemPrompt({ languageName: opts?.languageName }),
      prompt: transcriptToText(transcript),
      // Low temperature: distillation should faithfully reorganize what was said
      // (preserving wording + language), not creatively rewrite or translate it.
      temperature: 0.3,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      providerOptions: openrouterProviderOptions(),
    });

    const markdown = stripCodeFences(text ?? "");
    if (markdown.length === 0) {
      return { markdown: fallbackMarkdown(transcript) };
    }
    return { markdown };
  } catch {
    // Never lose the session to a model/transport failure — fall back.
    return { markdown: fallbackMarkdown(transcript) };
  }
}

/**
 * Merge freshly-distilled interview notes INTO the existing canonical profile so
 * the twin keeps a single, consistent source of truth — newer statements
 * overriding older ones on conflict (see {@link buildProfileMergeSystemPrompt}).
 *
 * Returns the complete updated profile markdown, or `null` when it can't merge
 * (no OpenRouter key, a model/transport error, or empty output). A null result
 * tells the caller to fall back to writing a standalone file rather than risk
 * clobbering the canonical profile with bad or empty content.
 *
 * @param existingProfile The current canonical profile markdown.
 * @param newNotes The just-distilled notes from the latest interview.
 * @param opts.languageName Human language the interview ran in (preserved, never
 *   translated).
 */
export async function mergeIntoProfile(
  existingProfile: string,
  newNotes: string,
  opts?: { languageName?: string; docLabel?: string },
): Promise<{ markdown: string } | null> {
  if (!hasOpenRouter()) return null;

  try {
    const { text } = await generateText({
      model: getChatModel(),
      system: buildProfileMergeSystemPrompt({
        languageName: opts?.languageName,
        docLabel: opts?.docLabel,
      }),
      prompt: `CURRENT DOCUMENT\n\n${existingProfile}\n\n---\n\nNEW NOTES FROM THE LATEST INTERVIEW\n\n${newNotes}`,
      // Low temperature: this is a faithful reconciliation, not a rewrite.
      temperature: 0.3,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      providerOptions: openrouterProviderOptions(),
    });

    const markdown = stripCodeFences(text ?? "");
    return markdown.length > 0 ? { markdown } : null;
  } catch {
    return null;
  }
}

/**
 * Classify where a just-finished interview belongs: the general profile, an
 * existing project, or a new project. Best-effort — returns `{ kind: "profile" }`
 * when there's no brain (demo mode) or on any parse/transport error, so routing
 * always has a safe default. The result is a SUGGESTION the owner can override.
 *
 * @param transcript The finalized interview transcript.
 * @param projects Existing projects (slug + name) the interview could route to.
 */
export async function classifyTarget(
  transcript: TranscriptEntry[],
  projects: RouteProject[],
): Promise<RouteTarget> {
  if (!hasOpenRouter()) return { kind: "profile" };

  try {
    const { text } = await generateText({
      model: getChatModel(),
      system: buildRoutingSystemPrompt(projects),
      // Cap the transcript — the classifier only needs the gist, not every word.
      prompt: transcriptToText(transcript).slice(0, 12_000),
      temperature: 0,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      providerOptions: openrouterProviderOptions(),
    });
    return parseRouteTarget(text, projects);
  } catch {
    return { kind: "profile" };
  }
}

/**
 * Suggest updates to the owner's structured identity (role, short bio) based on
 * the interview — the bridge from corpus to config. Conservative and best-effort:
 * returns only fields that should change and differ from the current value;
 * `[]` when there's no brain, no change, or any error. Suggestions are surfaced
 * for the owner to CONFIRM — never auto-applied.
 *
 * @param transcript The finalized interview transcript.
 * @param current The owner's current role + short bio.
 */
export async function suggestProfileUpdates(
  transcript: TranscriptEntry[],
  current: { role: string; shortBio: string },
): Promise<ProfileSuggestion[]> {
  if (!hasOpenRouter()) return [];

  try {
    const { text } = await generateText({
      model: getChatModel(),
      system: buildProfileSuggestSystemPrompt(current),
      prompt: transcriptToText(transcript).slice(0, 12_000),
      temperature: 0.2,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      providerOptions: openrouterProviderOptions(),
    });

    const raw = stripCodeFences(text ?? "");
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return [];
    const obj = JSON.parse(match[0]) as { role?: unknown; shortBio?: unknown };

    const out: ProfileSuggestion[] = [];
    const role = typeof obj.role === "string" ? obj.role.trim() : "";
    if (role && role !== current.role.trim()) {
      out.push({ field: "role", label: "Role", current: current.role, suggested: role });
    }
    const shortBio = typeof obj.shortBio === "string" ? obj.shortBio.trim() : "";
    if (shortBio && shortBio !== current.shortBio.trim()) {
      out.push({ field: "shortBio", label: "Short bio", current: current.shortBio, suggested: shortBio });
    }
    return out;
  } catch {
    return [];
  }
}

/** Parse the classifier's JSON into a validated RouteTarget; profile on doubt. */
function parseRouteTarget(text: string, projects: RouteProject[]): RouteTarget {
  try {
    const raw = stripCodeFences(text ?? "");
    // Tolerate stray prose around the JSON object.
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return { kind: "profile" };
    const obj = JSON.parse(match[0]) as { kind?: string; slug?: string; name?: string };

    if (obj.kind === "project" && typeof obj.slug === "string") {
      return projects.some((p) => p.slug === obj.slug)
        ? { kind: "project", slug: obj.slug }
        : { kind: "profile" };
    }
    if (obj.kind === "new-project" && typeof obj.name === "string" && obj.name.trim()) {
      return { kind: "new-project", name: obj.name.trim().slice(0, 80) };
    }
    return { kind: "profile" };
  } catch {
    return { kind: "profile" };
  }
}
