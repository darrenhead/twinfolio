// ─────────────────────────────────────────────────────────────────────────────
// languages.ts — languages the voice interview can be conducted in.
//
// `code` is BCP-47 → Gemini Live's `speechConfig.languageCode`. `label` is for
// the picker; `name` goes into the interviewer system prompt (some languages —
// e.g. Japanese — need the prompt to specify the language too, not just the
// speech code). "" = the model default (English).
//
// This mirrors Gemini Live's 97 supported languages
// (https://ai.google.dev/gemini-api/docs/live-api/capabilities#supported-languages).
// NOTE: the DEFAULT interview model is native-audio, which auto-detects and can
// switch languages mid-conversation — it IGNORES `languageCode` and is steered
// by `name` in the prompt. The explicit `code` only takes effect on half-cascade
// models. The most common dozen keep their region-tagged codes (es-ES, de-DE …);
// the long tail uses the base language code from Google's table.
// ─────────────────────────────────────────────────────────────────────────────

export type InterviewLanguage = { code: string; label: string; name: string };

export const INTERVIEW_LANGUAGES: InterviewLanguage[] = [
  // English first — the model default (Radix Select reserves "" so it rides as
  // a sentinel in the UI; see language-select.tsx).
  { code: "", label: "English", name: "English" },
  { code: "af", label: "Afrikaans", name: "Afrikaans" },
  { code: "ak", label: "Akan", name: "Akan" },
  { code: "sq", label: "Albanian · Shqip", name: "Albanian (Shqip)" },
  { code: "am", label: "Amharic · አማርኛ", name: "Amharic (አማርኛ)" },
  { code: "ar-XA", label: "Arabic · العربية", name: "Arabic (العربية)" },
  { code: "hy", label: "Armenian · Հայերեն", name: "Armenian (Հայերեն)" },
  { code: "as", label: "Assamese · অসমীয়া", name: "Assamese (অসমীয়া)" },
  { code: "az", label: "Azerbaijani · Azərbaycanca", name: "Azerbaijani (Azərbaycanca)" },
  { code: "eu", label: "Basque · Euskara", name: "Basque (Euskara)" },
  { code: "be", label: "Belarusian · Беларуская", name: "Belarusian (Беларуская)" },
  { code: "bn", label: "Bengali · বাংলা", name: "Bengali (বাংলা)" },
  { code: "bs", label: "Bosnian · Bosanski", name: "Bosnian (Bosanski)" },
  { code: "bg", label: "Bulgarian · Български", name: "Bulgarian (Български)" },
  { code: "my", label: "Burmese · မြန်မာ", name: "Burmese (မြန်မာ)" },
  { code: "ca", label: "Catalan · Català", name: "Catalan (Català)" },
  { code: "ceb", label: "Cebuano", name: "Cebuano" },
  { code: "cmn-CN", label: "Mandarin · 中文", name: "Mandarin Chinese (中文)" },
  { code: "hr", label: "Croatian · Hrvatski", name: "Croatian (Hrvatski)" },
  { code: "cs", label: "Czech · Čeština", name: "Czech (Čeština)" },
  { code: "da", label: "Danish · Dansk", name: "Danish (Dansk)" },
  { code: "nl-NL", label: "Dutch · Nederlands", name: "Dutch (Nederlands)" },
  { code: "et", label: "Estonian · Eesti", name: "Estonian (Eesti)" },
  { code: "fo", label: "Faroese · Føroyskt", name: "Faroese (Føroyskt)" },
  { code: "fil", label: "Filipino", name: "Filipino" },
  { code: "fi", label: "Finnish · Suomi", name: "Finnish (Suomi)" },
  { code: "fr-FR", label: "French · Français", name: "French (Français)" },
  { code: "gl", label: "Galician · Galego", name: "Galician (Galego)" },
  { code: "ka", label: "Georgian · ქართული", name: "Georgian (ქართული)" },
  { code: "de-DE", label: "German · Deutsch", name: "German (Deutsch)" },
  { code: "el", label: "Greek · Ελληνικά", name: "Greek (Ελληνικά)" },
  { code: "gu", label: "Gujarati · ગુજરાતી", name: "Gujarati (ગુજરાતી)" },
  { code: "ha", label: "Hausa", name: "Hausa" },
  { code: "iw", label: "Hebrew · עברית", name: "Hebrew (עברית)" },
  { code: "hi-IN", label: "Hindi · हिन्दी", name: "Hindi (हिन्दी)" },
  { code: "hu", label: "Hungarian · Magyar", name: "Hungarian (Magyar)" },
  { code: "is", label: "Icelandic · Íslenska", name: "Icelandic (Íslenska)" },
  { code: "id", label: "Indonesian · Bahasa Indonesia", name: "Indonesian (Bahasa Indonesia)" },
  { code: "ga", label: "Irish · Gaeilge", name: "Irish (Gaeilge)" },
  { code: "it-IT", label: "Italian · Italiano", name: "Italian (Italiano)" },
  { code: "ja-JP", label: "Japanese · 日本語", name: "Japanese (日本語)" },
  { code: "kn", label: "Kannada · ಕನ್ನಡ", name: "Kannada (ಕನ್ನಡ)" },
  { code: "kk", label: "Kazakh · Қазақша", name: "Kazakh (Қазақша)" },
  { code: "km", label: "Khmer · ខ្មែរ", name: "Khmer (ខ្មែរ)" },
  { code: "rw", label: "Kinyarwanda", name: "Kinyarwanda" },
  { code: "ko-KR", label: "Korean · 한국어", name: "Korean (한국어)" },
  { code: "ku", label: "Kurdish · Kurdî", name: "Kurdish (Kurdî)" },
  { code: "ky", label: "Kyrgyz · Кыргызча", name: "Kyrgyz (Кыргызча)" },
  { code: "lo", label: "Lao · ລາວ", name: "Lao (ລາວ)" },
  { code: "lv", label: "Latvian · Latviešu", name: "Latvian (Latviešu)" },
  { code: "lt", label: "Lithuanian · Lietuvių", name: "Lithuanian (Lietuvių)" },
  { code: "mk", label: "Macedonian · Македонски", name: "Macedonian (Македонски)" },
  { code: "ms", label: "Malay · Bahasa Melayu", name: "Malay (Bahasa Melayu)" },
  { code: "ml", label: "Malayalam · മലയാളം", name: "Malayalam (മലയാളം)" },
  { code: "mt", label: "Maltese · Malti", name: "Maltese (Malti)" },
  { code: "mi", label: "Maori · Māori", name: "Maori (Māori)" },
  { code: "mr", label: "Marathi · मराठी", name: "Marathi (मराठी)" },
  { code: "mn", label: "Mongolian · Монгол", name: "Mongolian (Монгол)" },
  { code: "ne", label: "Nepali · नेपाली", name: "Nepali (नेपाली)" },
  { code: "no", label: "Norwegian · Norsk", name: "Norwegian (Norsk)" },
  { code: "or", label: "Odia · ଓଡ଼ିଆ", name: "Odia (ଓଡ଼ିଆ)" },
  { code: "om", label: "Oromo · Afaan Oromoo", name: "Oromo (Afaan Oromoo)" },
  { code: "ps", label: "Pashto · پښتو", name: "Pashto (پښتو)" },
  { code: "fa", label: "Persian · فارسی", name: "Persian (فارسی)" },
  { code: "pl", label: "Polish · Polski", name: "Polish (Polski)" },
  { code: "pt-BR", label: "Portuguese · Português", name: "Portuguese (Português)" },
  { code: "pa", label: "Punjabi · ਪੰਜਾਬੀ", name: "Punjabi (ਪੰਜਾਬੀ)" },
  { code: "qu", label: "Quechua · Runa Simi", name: "Quechua (Runa Simi)" },
  { code: "ro", label: "Romanian · Română", name: "Romanian (Română)" },
  { code: "rm", label: "Romansh · Rumantsch", name: "Romansh (Rumantsch)" },
  { code: "ru-RU", label: "Russian · Русский", name: "Russian (Русский)" },
  { code: "sr", label: "Serbian · Српски", name: "Serbian (Српски)" },
  { code: "sd", label: "Sindhi · سنڌي", name: "Sindhi (سنڌي)" },
  { code: "si", label: "Sinhala · සිංහල", name: "Sinhala (සිංහල)" },
  { code: "sk", label: "Slovak · Slovenčina", name: "Slovak (Slovenčina)" },
  { code: "sl", label: "Slovenian · Slovenščina", name: "Slovenian (Slovenščina)" },
  { code: "so", label: "Somali · Soomaali", name: "Somali (Soomaali)" },
  { code: "st", label: "Southern Sotho · Sesotho", name: "Southern Sotho (Sesotho)" },
  { code: "es-ES", label: "Spanish · Español", name: "Spanish (Español)" },
  { code: "sw", label: "Swahili · Kiswahili", name: "Swahili (Kiswahili)" },
  { code: "sv", label: "Swedish · Svenska", name: "Swedish (Svenska)" },
  { code: "tg", label: "Tajik · Тоҷикӣ", name: "Tajik (Тоҷикӣ)" },
  { code: "ta", label: "Tamil · தமிழ்", name: "Tamil (தமிழ்)" },
  { code: "te", label: "Telugu · తెలుగు", name: "Telugu (తెలుగు)" },
  { code: "th", label: "Thai · ไทย", name: "Thai (ไทย)" },
  { code: "tn", label: "Tswana · Setswana", name: "Tswana (Setswana)" },
  { code: "tr", label: "Turkish · Türkçe", name: "Turkish (Türkçe)" },
  { code: "tk", label: "Turkmen · Türkmençe", name: "Turkmen (Türkmençe)" },
  { code: "uk", label: "Ukrainian · Українська", name: "Ukrainian (Українська)" },
  { code: "ur", label: "Urdu · اردو", name: "Urdu (اردو)" },
  { code: "uz", label: "Uzbek · Oʻzbekcha", name: "Uzbek (Oʻzbekcha)" },
  { code: "vi", label: "Vietnamese · Tiếng Việt", name: "Vietnamese (Tiếng Việt)" },
  { code: "cy", label: "Welsh · Cymraeg", name: "Welsh (Cymraeg)" },
  { code: "fy", label: "Western Frisian · Frysk", name: "Western Frisian (Frysk)" },
  { code: "wo", label: "Wolof", name: "Wolof" },
  { code: "yo", label: "Yoruba · Yorùbá", name: "Yoruba (Yorùbá)" },
  { code: "zu", label: "Zulu · isiZulu", name: "Zulu (isiZulu)" },
];

/** Human language name for a code (for the system prompt). "" → "". */
export function languageNameForCode(code: string): string {
  return INTERVIEW_LANGUAGES.find((l) => l.code === code)?.name ?? "";
}

/** Validate a BCP-47-ish code (defence for the per-session client override). */
export function isValidLanguageCode(code: string): boolean {
  return /^[a-z]{2,3}(-[a-zA-Z0-9]{2,8})*$/i.test(code);
}
