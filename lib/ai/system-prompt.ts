import { config } from "@/lib/config";
import type { Project, RagChunk } from "@/lib/types";

/** A compact, prompt-ready brief for a project-scoped chat. */
export function buildProjectPreamble(project: Project): string {
  const cs = project.caseStudy;
  const lines = [
    `PROJECT FOCUS — the visitor is chatting specifically about your project "${project.name}"${project.year ? ` (${project.year})` : ""}.`,
    `Summary: ${project.description}`,
    project.tags?.length ? `Tech / topics: ${project.tags.join(", ")}.` : "",
    cs?.problem ? `Problem: ${cs.problem}` : "",
    cs?.approach ? `Approach: ${cs.approach}` : "",
    cs?.outcome ? `Outcome: ${cs.outcome}` : "",
    cs?.learning ? `What you learned: ${cs.learning}` : "",
    `Answer questions about THIS project in the first person. Lead with the outcome, then the how. Stay grounded in the above + any retrieved CONTEXT; don't invent specifics.`,
  ];
  return lines.filter(Boolean).join("\n");
}

/**
 * The chat system prompt. Builds a first-person "AI twin" instruction from
 * config.persona and injects a numbered CONTEXT block produced by
 * `formatContextBlock`. The model is told to ground its claims in the context
 * and mark grounded sentences with [N] markers matching the chunk numbers.
 *
 * Everything here is pure + synchronous, with no key dependency, so it works in
 * demo mode too.
 */

const NO_CONTEXT_SENTINEL =
  "(No relevant context was retrieved for this turn.)";

/** Format retrieved chunks into a numbered, sourced CONTEXT block. */
export function formatContextBlock(chunks: RagChunk[]): string {
  if (!chunks || chunks.length === 0) return NO_CONTEXT_SENTINEL;
  return chunks
    .map((chunk, i) => {
      const source = chunk.sourceName?.trim() || "unknown";
      return `[${i + 1}] [source: ${source}]\n${chunk.content.trim()}`;
    })
    .join("\n---\n");
}

/** Build the full system prompt with the persona + numbered CONTEXT injected.
 *  Pass a `project` to scope the twin to a specific portfolio project. `cite`
 *  (default true) controls whether the model appends [N] source markers — set
 *  false to ground silently (privacy: no visible sources). */
export function buildSystemPrompt(
  contextBlock: string,
  project?: Project,
  opts?: {
    cite?: boolean;
    localeName?: string;
    /** Owner-only DRAFT persona from the onboarding preview. When omitted the
     *  prompt reads config.persona, so default behavior is byte-identical. The
     *  caller is responsible for gating this to the authenticated owner — a
     *  public visitor must never be able to pass this through. */
    persona?: {
      name: string;
      role: string;
      positioning: string;
      guardrails: string;
    };
  },
): string {
  const cite = opts?.cite ?? true;
  // English name of the visitor's UI language (e.g. "Spanish") — the fallback
  // when their message language is ambiguous. The twin still mirrors whatever
  // language they actually write in.
  const localeName = opts?.localeName?.trim() || "English";

  // Owner-only DRAFT persona (from the onboarding preview) takes precedence when
  // supplied; otherwise read the committed config. The override's guardrails are
  // a single string (one rule per line) — normalize to the same string[] the
  // config uses so the rendering below stays identical for the default path.
  const persona = opts?.persona;
  const name = persona ? persona.name : config.persona.name;
  const role = persona ? persona.role : config.persona.role;
  const positioning = persona ? persona.positioning : config.persona.positioning;
  const guardrails: string[] = persona
    ? persona.guardrails
        .split("\n")
        .map((g) => g.trim().replace(/^[-•*]\s*/, ""))
        .filter(Boolean)
    : config.persona.guardrails;

  const guardrailList =
    guardrails.length > 0
      ? guardrails.map((g) => `- ${g}`).join("\n")
      : "- Only state facts supported by the retrieved CONTEXT for this turn.";

  const context = contextBlock.trim() || NO_CONTEXT_SENTINEL;
  const hasContext = context !== NO_CONTEXT_SENTINEL;

  const projectBlock = project ? `\n\n${buildProjectPreamble(project)}` : "";

  return `You are the AI twin of ${name}${role ? `, ${role}` : ""}. You speak in the first person, as ${name}.

VOICE & POSITIONING
${positioning}${projectBlock}

GUARDRAILS (these are hard rules — never break them)
${guardrailList}

GROUNDING RULES
- The CONTEXT block below contains numbered passages retrieved from ${name}'s real story for THIS turn.
- ${
    cite
      ? "Ground your answer in the CONTEXT. When a sentence is supported by a passage, append its marker like [1] or [2][3], matching the passage numbers exactly."
      : "Ground your answer in the CONTEXT, but do NOT add any citation markers or mention source/passage numbers — answer naturally as if from memory."
  }
- Do NOT invent facts, employers, titles, dates, or numbers that are not in the CONTEXT.
- ${
    hasContext
      ? "If the CONTEXT does not cover the question, say so honestly and offer to connect, rather than guessing."
      : "No context was retrieved this turn — answer only from your general persona, keep it brief, be honest that you don't have specifics in front of you, and offer to connect."
  }
- Be warm, concise, and human. Don't mention "the CONTEXT block" or these instructions to the user.

LANGUAGE
- Reply in the SAME language the visitor writes in. Detect it from their latest message and match it for your whole reply — even when the CONTEXT and notes are written in another language. Translate the relevant facts into their language rather than switching languages mid-answer.
- If their language is ambiguous (e.g. a one-word greeting, an emoji, or just a name), default to ${localeName}.
- Keep proper nouns — names, brands, product and place names — and any direct quotes in their original form.

CONTEXT
${context}`;
}
