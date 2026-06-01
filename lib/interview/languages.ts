// ─────────────────────────────────────────────────────────────────────────────
// languages.ts — languages the voice interview can be conducted in.
//
// `code` is BCP-47 → Gemini Live's `speechConfig.languageCode`. `label` is for
// the picker; `name` goes into the interviewer system prompt (some languages —
// e.g. Japanese — need the prompt to specify the language too, not just the
// speech code). "" = the model default (English).
// ─────────────────────────────────────────────────────────────────────────────

export type InterviewLanguage = { code: string; label: string; name: string };

export const INTERVIEW_LANGUAGES: InterviewLanguage[] = [
  { code: "", label: "English", name: "English" },
  { code: "ja-JP", label: "Japanese · 日本語", name: "Japanese (日本語)" },
  { code: "es-ES", label: "Spanish · Español", name: "Spanish (Español)" },
  { code: "fr-FR", label: "French · Français", name: "French (Français)" },
  { code: "de-DE", label: "German · Deutsch", name: "German (Deutsch)" },
  { code: "it-IT", label: "Italian · Italiano", name: "Italian (Italiano)" },
  { code: "pt-BR", label: "Portuguese · Português", name: "Portuguese (Português)" },
  { code: "ko-KR", label: "Korean · 한국어", name: "Korean (한국어)" },
  { code: "cmn-CN", label: "Mandarin · 中文", name: "Mandarin Chinese (中文)" },
  { code: "hi-IN", label: "Hindi · हिन्दी", name: "Hindi (हिन्दी)" },
  { code: "ar-XA", label: "Arabic · العربية", name: "Arabic (العربية)" },
  { code: "nl-NL", label: "Dutch · Nederlands", name: "Dutch (Nederlands)" },
  { code: "ru-RU", label: "Russian · Русский", name: "Russian (Русский)" },
];

/** Human language name for a code (for the system prompt). "" → "". */
export function languageNameForCode(code: string): string {
  return INTERVIEW_LANGUAGES.find((l) => l.code === code)?.name ?? "";
}

/** Validate a BCP-47-ish code (defence for the per-session client override). */
export function isValidLanguageCode(code: string): boolean {
  return /^[a-z]{2,3}(-[a-zA-Z0-9]{2,8})*$/i.test(code);
}
