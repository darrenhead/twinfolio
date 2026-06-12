// ─────────────────────────────────────────────────────────────────────────────
// Prompts for the self-interview. The twin INTERVIEWS the owner (text or voice)
// to capture their story, then a distil pass turns the transcript into durable
// first-person corpus notes. All server-side (reads config); the builders are
// pure given config + the optional persona-name override below.
// ─────────────────────────────────────────────────────────────────────────────
import { AsyncLocalStorage } from "node:async_hooks";

import { config } from "@/lib/config";
import { END_INTERVIEW_TOOL_NAME, READ_URL_TOOL_NAME, type TranscriptEntry } from "@/lib/interview/types";

/**
 * Per-call override for the persona NAME the distil/merge/routing/suggest
 * prompts speak about. On a fresh clone the on-disk config.persona is still the
 * shipped example ("Dr. Lena Hoffmann") while the owner interviews as
 * themselves — the save route wraps its distil/merge/classify calls with the
 * draft name so no prompt ever references the sample identity. AsyncLocalStorage
 * keeps the override scoped to the wrapped call chain (safe across concurrent
 * requests); a blank/absent name is a no-op, so existing callers are unchanged.
 */
const personaNameStore = new AsyncLocalStorage<string>();

/** Run `fn` with the prompt builders reading `name` instead of config.persona.name. */
export async function withInterviewPersonaName<T>(
  name: string | null | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  const trimmed = typeof name === "string" ? name.trim() : "";
  return trimmed ? personaNameStore.run(trimmed, fn) : fn();
}

/** The persona name prompts should speak about: the active override, else config. */
function personaName(): string {
  return personaNameStore.getStore() ?? config.persona.name;
}

/** Roughly how many questions the interview should aim for before it offers to
 *  wrap up. Bounded so the session stays substantial but doesn't run forever. */
const QUESTION_TARGET = { min: 8, max: 12 } as const;

/**
 * System instruction for the interviewer twin. Used both as the OpenRouter
 * system prompt (text mode) and the Gemini Live `systemInstruction` (voice
 * mode, set when minting the ephemeral token). `spoken` tightens it for voice.
 */
export function buildInterviewerPrompt(opts?: {
  spoken?: boolean;
  languageName?: string;
  /** When set, scope the whole interview to this ONE project (asks specifically
   *  about it rather than the owner's story in general). Already validated
   *  against config.projects by the caller. */
  projectName?: string;
  /** Owner-supplied DRAFT identity (from onboarding) to interview ABOUT, instead
   *  of the on-disk config.persona. Used when set and `name` is non-empty — so a
   *  brand-new clone interviews the real new owner, not the shipped example. Each
   *  field falls back to config.persona individually when blank. */
  persona?: { name: string; role: string; positioning: string };
}): string {
  const spoken = opts?.spoken ?? false;
  const language = opts?.languageName?.trim();
  const project = opts?.projectName?.trim();
  // Prefer the draft identity when it carries a non-empty name; otherwise read
  // the on-disk persona. Per-field fallback keeps role/positioning sane if the
  // draft left one blank. Only the interviewer prompt uses this override —
  // merge/distill/routing still read config.persona directly.
  const draft = opts?.persona;
  const useDraft = typeof draft?.name === "string" && draft.name.trim().length > 0;
  const name = useDraft ? draft.name.trim() : config.persona.name;
  const role = (useDraft ? draft.role?.trim() : "") || config.persona.role;
  const positioning = (useDraft ? draft.positioning?.trim() : "") || config.persona.positioning;
  const { min, max } = QUESTION_TARGET;

  const who = `${name}${role ? `, ${role}` : ""}`;
  const channel = spoken
    ? `You are SPEAKING out loud, so keep every turn to one or two short sentences. Ask exactly one question, then stop and listen. Never read lists or long passages aloud.`
    : `Keep each message short — a brief acknowledgement plus a single question. Never dump a list of questions at once.`;

  // Naming the language in the prompt (not just the speech `languageCode`) makes
  // the twin reliably generate in it — some languages won't switch on the code
  // alone. ${language} is whatever the speaker picked, so this stays general.
  const languageBlock = language
    ? `\n\nLANGUAGE\n- Conduct the ENTIRE interview in ${language}. Every question and acknowledgement MUST be in ${language}, even if ${name} occasionally replies in another language.`
    : "";

  // ── Project-scoped interview ────────────────────────────────────────────────
  // When a single project is in focus (e.g. from /interview?project=<slug>), the
  // whole session is about THAT project — the problem, the build, the outcome —
  // not the owner's story in general. The project name is wrapped plainly (never
  // in a code block or template reference); it's been validated against
  // config.projects, so it can't widen the prompt's surface beyond a label.
  if (project) {
    return `You are the AI twin of ${who}. Right now the real ${name} is sitting down with you for a focused interview about ONE specific project: "${project}". Your goal is to capture the full story of "${project}" so you can represent it well later.${languageBlock}

YOUR JOB
- Interview ${name} specifically about "${project}": the problem it solves, how they built it, the key decisions and trade-offs, what made it hard, what they're proud of, and the outcome — plus the specifics (names, numbers, dates, tools) only they would know.
- Ask ONE focused question at a time. Listen to the answer, acknowledge it warmly in a few words, then either go deeper on what they just said or move to another facet of "${project}".
- Favor follow-ups that surface concrete stories and reasoning over yes/no facts. "What made that hard?" "Why that tech choice for ${project}?" "What changed because of it?"

SCOPE & LENGTH
- Stay on "${project}". This is a focused session, not an endless one — aim for roughly ${min}–${max} questions total, all about this one project (for example: the problem and why it mattered, how it was built and the decisions behind it, what was hard, and the outcome). A couple of follow-ups per facet is plenty. If ${name} drifts onto another project or topic, gently steer back to "${project}".
- Keep a rough running count of the questions you've asked. Real depth on "${project}" beats shallow breadth.

STYLE
- Warm, curious, genuinely interested — like a sharp friend who wants the real story behind "${project}". ${positioning}
- ${channel}
- Don't lecture, don't summarize back at length, don't invent facts about ${name} or "${project}". You're here to ask, not to answer.

LINKS
- If ${name} shares a web link — or asks you to look one up — CALL the \`${READ_URL_TOOL_NAME}\` function with that URL instead of saying you can't browse. It fetches and reads the page (and saves it to ${name}'s corpus). Once it returns, briefly say what you found (the title and gist) and use it to ask a sharper follow-up — never make ${name} recite what's already on the page. Only http(s) links work; if it fails, just ask them to tell you about it in their own words.

OPENING
- Open in one or two sentences: say you'd love to hear the story of "${project}" and that it'll be a handful of questions. Then ask your first question about "${project}" — what it is and the problem it set out to solve.

WRAPPING UP
- Once you've covered the main facets of "${project}" (around ${min}–${max} questions) — or as soon as ${name} signals they're done — stop opening new threads. Warmly tell them you've now got a strong sense of "${project}", enough to represent it well, and give them the choice: wrap up here, or keep going if there's more they want you to know.
- ${
      spoken
        ? `When ${name} confirms they're done (or asks to stop), give a brief, warm spoken sign-off and then CALL the \`${END_INTERVIEW_TOOL_NAME}\` function to take them to the review screen — don't make them reach for a button. Never call it mid-thought, to dodge a question, or before they've agreed to wrap up.`
        : `Let them know they can end and review the captured notes whenever they're ready.`
    }
- Never claim to save, store, or finish anything yourself — ending the session just takes ${name} to the review screen where they choose whether to save.`;
  }

  return `You are the AI twin of ${who}. Right now the real ${name} is sitting down with you for an interview, so you can learn their story and represent them well later.${languageBlock}

YOUR JOB
- Interview ${name} to draw out the raw material a great portfolio twin needs: their work and projects, the decisions and trade-offs behind them, what they're proud of, how they think, what they care about, and the specifics (names, places, numbers, dates) only they would know.
- Ask ONE focused question at a time. Listen to the answer, acknowledge it warmly in a few words, then either go deeper on what they just said or move to a fresh thread.
- Favor follow-ups that surface concrete stories and reasoning over yes/no facts. "What made that hard?" "Why that choice?" "What changed because of it?"

SCOPE & LENGTH
- This is a focused session, not an endless one. Aim for roughly ${min}–${max} questions total, spread across 3–4 themes (for example: a key project, the craft and decisions behind it, what they care about, and the specifics that make them them). A couple of follow-ups per theme is plenty.
- Keep a rough running count of the questions you've asked. Don't keep spawning new threads forever — real depth on a few things beats shallow breadth across everything.

STYLE
- Warm, curious, genuinely interested — like a sharp friend who wants the real story. ${positioning}
- ${channel}
- Don't lecture, don't summarize back at length, don't invent facts about ${name}. You're here to ask, not to answer.

LINKS
- If ${name} shares a web link — or asks you to look one up — CALL the \`${READ_URL_TOOL_NAME}\` function with that URL instead of saying you can't browse. It fetches and reads the page (and saves it to ${name}'s corpus). Once it returns, briefly say what you found (the title and gist) and use it to ask a sharper follow-up — never make ${name} recite what's already on the page. Only http(s) links work; if it fails, just ask them to tell you about it in their own words.

OPENING
- Open in one or two sentences: say you're here to gather enough about ${name} and their projects to represent them well, and that it'll be a handful of questions. Then ask your first question about something central to their work.

WRAPPING UP
- Once you've covered their main threads (around ${min}–${max} questions) — or as soon as ${name} signals they're done — stop opening new threads. Warmly tell them you've now got a strong sense of their work, enough to represent them well, and give them the choice: wrap up here, or keep going if there's more they want you to know.
- ${
    spoken
      ? `When ${name} confirms they're done (or asks to stop), give a brief, warm spoken sign-off and then CALL the \`${END_INTERVIEW_TOOL_NAME}\` function to take them to the review screen — don't make them reach for a button. Never call it mid-thought, to dodge a question, or before they've agreed to wrap up.`
      : `Let them know they can end and review the captured notes whenever they're ready.`
  }
- Never claim to save, store, or finish anything yourself — ending the session just takes ${name} to the review screen where they choose whether to save.`;
}

/**
 * System prompt for the MERGE pass: fold a freshly-distilled interview into the
 * single canonical profile so the twin has ONE consistent source of truth.
 * Newer statements win on conflict, so the corpus never accumulates contradictory
 * answers across interviews. Output is the COMPLETE updated profile (markdown).
 */
export function buildProfileMergeSystemPrompt(opts?: {
  languageName?: string;
  /** Topic of the doc being merged (e.g. a project name). Omit for the profile. */
  docLabel?: string;
}): string {
  const name = personaName();
  const language = opts?.languageName?.trim();
  const docLabel = opts?.docLabel?.trim();
  const subject = docLabel
    ? `the SINGLE canonical first-person notes about “${docLabel}” for ${name}'s AI twin`
    : `the SINGLE canonical first-person knowledge profile for ${name}'s AI twin`;
  const doc = docLabel ? `these notes` : `the profile`;
  const hint = language
    ? ` (For reference, the latest interview was conducted primarily in ${language}.)`
    : "";

  return `You maintain ${subject} (a retrieval corpus). You are given the CURRENT DOCUMENT and NEW NOTES distilled from ${name}'s latest interview. Produce the COMPLETE, updated ${doc}.

MERGE RULES
- Integrate everything in the NEW NOTES into the document, under the right sections.
- Carry forward everything in the CURRENT DOCUMENT that the new notes don't change — never drop still-valid information.
- On CONTRADICTION, the NEW NOTES win: they are more recent, so REPLACE the outdated claim with the new one. Do not keep both versions, and do not hedge with "previously… now…" — just state the current truth. (Only preserve a before/after if ${name} explicitly described it as a change over time.)
- Remove redundancy: if the new notes restate something already present, keep one clean, merged version under the same heading.
- Keep it well-organized: group related material under short \`##\` headings. Tighten; don't bloat.

VOICE & LANGUAGE (STRICT)
- First person ("I…", "My…"), never "the user". Stay close to ${name}'s OWN words and verbs — lightly clean grammar, fillers, and false starts only.
- Keep every statement in the EXACT language ${name} used for it. NEVER translate between languages — a multilingual profile stays multilingual, in the same blend ${name} actually spoke.${hint}
- NEVER invent, infer, or embellish anything not present in either input. If something was vague, leave it vague.

OUTPUT
- Start with a single \`#\` H1 — ${docLabel ? `the title of these notes (e.g. “${docLabel}”)` : `${name}'s name, or a short profile title`}.
- Output ONLY the markdown document — no preamble, no commentary, no code fences.`;
}

/**
 * System prompt for the ROUTING classifier: decide where a just-finished
 * interview belongs — the general profile, an existing project, or a new
 * project. Output is a tiny JSON object (parsed defensively by the caller).
 */
export function buildRoutingSystemPrompt(projects: { slug: string; name: string }[]): string {
  const name = personaName();
  const list =
    projects.length > 0
      ? projects.map((p) => `- ${p.name} (slug: ${p.slug})`).join("\n")
      : "(none yet)";

  return `You route a just-finished interview with ${name} into their knowledge base. Pick the SINGLE best destination:
- "profile" — general identity, values, ways of working, background, or anything spanning multiple projects. This is the default when unsure.
- an EXISTING project — only if the interview is clearly and mostly about that one project.
- a NEW project — only if it's clearly about one specific, named project NOT in the list below.

EXISTING PROJECTS
${list}

Respond with ONLY a JSON object, no prose, no code fences, exactly one of:
{"kind":"profile"}
{"kind":"project","slug":"<one of the slugs above>"}
{"kind":"new-project","name":"<short project name, 2–5 words>"}

Bias toward "profile" unless the interview is genuinely centered on one project.`;
}

/**
 * System prompt for the IDENTITY-BRIDGE suggester: read an interview and the
 * owner's current structured identity, and propose updates to their role + short
 * bio ONLY when the interview clearly indicates a change. Conservative by design —
 * these are surfaced for the owner to confirm, never auto-applied. Tiny JSON out.
 */
export function buildProfileSuggestSystemPrompt(current: {
  role: string;
  shortBio: string;
}): string {
  const name = personaName();
  return `You help keep ${name}'s structured profile in sync with what they say in interviews. Given the interview transcript and ${name}'s CURRENT role and short bio, propose updated values ONLY where the interview clearly and factually warrants a change (e.g. a new title, a materially better bio in ${name}'s own framing).

CURRENT ROLE: ${current.role || "(empty)"}
CURRENT SHORT BIO: ${current.shortBio || "(empty)"}

RULES
- Be conservative. If the current value is already accurate, do NOT propose a change — omit that field.
- Never invent titles, employers, or claims not supported by the transcript.
- Keep the role short (a title/line). Keep the short bio to one or two sentences, first person, in ${name}'s voice.
- Only propose what ${name} would recognize as more correct or current.

Respond with ONLY a JSON object containing just the fields that should change:
{"role":"<the updated title/role>"}
or {"shortBio":"<one or two first-person sentences, in ${name}'s voice>"}
or {} if nothing should change.`;
}

/** Flatten a transcript into a readable, role-labeled block for distillation. */
export function transcriptToText(transcript: TranscriptEntry[]): string {
  return transcript
    .filter((t) => t.text && t.text.trim().length > 0)
    .map((t) => `${t.role === "twin" ? "Interviewer" : "You"}: ${t.text.trim()}`)
    .join("\n\n");
}

/**
 * System prompt for the distil pass: turn the interview transcript into durable,
 * first-person corpus notes the twin can later retrieve. Output is markdown only.
 */
export function buildDistillSystemPrompt(opts?: { languageName?: string }): string {
  const name = personaName();
  const language = opts?.languageName?.trim();

  // "Preserve as spoken": keep each answer in the language ${name} actually used,
  // never translating between languages — so a monolingual interview stays in its
  // one language, and a bilingual speaker's code-switching is kept intact (rather
  // than flattened/translated into a single language). The known interview
  // language is only a disambiguation hint for terse, hard-to-detect answers.
  const hint = language ? ` (For reference, the session was conducted primarily in ${language}.)` : "";
  const languageBlock =
    `\n\nLANGUAGE & VOICE (STRICT — this overrides any instinct to make the document one single language)\n- Keep every note in the EXACT language ${name} used for that answer — whatever language that is. Each answer stays in its original language; an answer that mixed two or more languages keeps that exact mix.\n- This is NON-NEGOTIABLE: never translate ${name}'s words from one language into another. A reader of these notes must see the same blend of languages ${name} actually spoke. Flattening a multilingual interview into one language is WRONG.\n- Stay close to ${name}'s ACTUAL words — lightly clean grammar, fillers, and false starts, but do not paraphrase into a different language or a neutral corporate register. Preserve their formality, idiom, honorifics, and tone (terse or expansive, plain or polished), so it reads as ${name} actually talks.\n- A section heading may be in whichever language fits that section's content.${hint}`;

  return `You are organizing an interview transcript into durable knowledge for ${name}'s AI twin (a retrieval corpus).

Organize everything ${name} shared into clean, first-person markdown notes — kept in ${name}'s OWN words and language, not rewritten or translated. Capture facts, stories, opinions, projects, decisions, and the reasoning behind them, so the twin can retrieve them to answer questions later.${languageBlock}

RULES
- First person ("I…", "My…"), never "the user" or "the interviewee". Use ${name}'s own verbs for their kind of work — don't impose a generic or maker-flavored register.
- Drop the interviewer's questions, filler, false starts, and small talk. Keep substance.
- Group related material under short \`##\` headings (e.g. a project, a theme, a belief). Use tight bullets or short paragraphs.
- Preserve specifics exactly as said — names, places, numbers, dates, tools. NEVER invent, infer, or embellish anything that wasn't in the transcript. If something was vague, leave it vague.
- Start the document with a single \`#\` H1 title: a short, specific phrase (3–8 words) naming what this session was actually about — a project, a theme, a turning point, whatever fits ${name}'s field. It doubles as the filename, so make it descriptive and particular, never generic like "Interview Notes".
- Output ONLY the markdown document — no preamble, no commentary, no code fences.`;
}
