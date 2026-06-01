// ─────────────────────────────────────────────────────────────────────────────
// Distil an interview transcript into durable, first-person markdown corpus notes.
//
// With an OpenRouter key the default brain rewrites the transcript per the distil
// system prompt. Without one (demo mode), we synthesize a deterministic markdown
// doc straight from the owner's answers — so the save flow always produces usable
// notes and never hard-depends on a paid model being configured.
// ─────────────────────────────────────────────────────────────────────────────
import { generateText } from "ai";

import { getChatModel, hasOpenRouter, openrouterProviderOptions } from "@/lib/ai/openrouter";
import { buildDistillSystemPrompt, transcriptToText } from "@/lib/interview/prompts";
import type { TranscriptEntry } from "@/lib/interview/types";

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
