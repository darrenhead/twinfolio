// ─────────────────────────────────────────────────────────────────────────────
// i18n config — the SINGLE source of truth for the app's UI languages.
//
// To add a language:
//   1. add its code to `locales` below,
//   2. add a `localeMeta` entry (native + English name, and a `country` ISO-3166
//      alpha-2 code for a flag — OMIT `country` for a pan-regional language like
//      English/Spanish/Arabic to show a globe instead),
//   3. create `messages/<code>.json` (copy en.json and translate the values).
// The picker, the cookie negotiation and the provider pick it up automatically.
//
// Locale is carried in a COOKIE, never in the URL: /projects/foo stays
// /projects/foo in every language (no /en/ prefix). See i18n/request.ts.
// ─────────────────────────────────────────────────────────────────────────────

/** UI locales, ordered roughly by global reach. `en` is the source. */
export const locales = [
  "en",
  "zh",
  "es",
  "hi",
  "ar",
  "bn",
  "fr",
  "de",
  "ja",
  "pt",
  "ru",
  "tr",
  "it",
  "ko",
  "zh-Hant",
  "vi",
  "th",
  "id",
  "nl",
  "pl",
  "uk",
  "fa",
  "ur",
  "ms",
  "sw",
  "ta",
  "fil",
  "ro",
  "el",
  "he",
  "pa",
  "te",
  "mr",
  "cs",
  "hu",
  "sv",
  "da",
  "am",
  "km",
  "ne",
] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** Cookie that carries the chosen UI locale (read in i18n/request.ts). */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/**
 * Display data for the language picker. `native` is the language in its own
 * script; `english` the English name; `country` is an ISO 3166-1 alpha-2 code
 * for a flag. Pan-regional languages (no single home country) omit `country`
 * and render a globe instead.
 */
export const localeMeta: Record<
  Locale,
  { native: string; english: string; country?: string }
> = {
  en: { native: "English", english: "English" }, // globe — spans many countries
  zh: { native: "简体中文", english: "Chinese (Simplified)" }, // globe
  es: { native: "Español", english: "Spanish" }, // globe
  hi: { native: "हिन्दी", english: "Hindi", country: "in" },
  ar: { native: "العربية", english: "Arabic" }, // globe (RTL)
  bn: { native: "বাংলা", english: "Bengali", country: "bd" },
  fr: { native: "Français", english: "French", country: "fr" },
  de: { native: "Deutsch", english: "German", country: "de" },
  ja: { native: "日本語", english: "Japanese", country: "jp" },
  pt: { native: "Português (Brasil)", english: "Portuguese", country: "br" },
  ru: { native: "Русский", english: "Russian", country: "ru" },
  tr: { native: "Türkçe", english: "Turkish", country: "tr" },
  it: { native: "Italiano", english: "Italian", country: "it" },
  ko: { native: "한국어", english: "Korean", country: "kr" },
  "zh-Hant": { native: "繁體中文", english: "Chinese (Traditional)" }, // globe
  vi: { native: "Tiếng Việt", english: "Vietnamese", country: "vn" },
  th: { native: "ไทย", english: "Thai", country: "th" },
  id: { native: "Bahasa Indonesia", english: "Indonesian", country: "id" },
  nl: { native: "Nederlands", english: "Dutch", country: "nl" },
  pl: { native: "Polski", english: "Polish", country: "pl" },
  uk: { native: "Українська", english: "Ukrainian", country: "ua" },
  fa: { native: "فارسی", english: "Persian", country: "ir" }, // RTL
  ur: { native: "اردو", english: "Urdu", country: "pk" }, // RTL
  ms: { native: "Bahasa Melayu", english: "Malay", country: "my" },
  sw: { native: "Kiswahili", english: "Swahili" }, // globe — pan-East-African
  ta: { native: "தமிழ்", english: "Tamil" }, // globe — India/Sri Lanka/Singapore
  fil: { native: "Filipino", english: "Filipino", country: "ph" },
  ro: { native: "Română", english: "Romanian", country: "ro" },
  el: { native: "Ελληνικά", english: "Greek", country: "gr" },
  he: { native: "עברית", english: "Hebrew", country: "il" }, // RTL
  pa: { native: "ਪੰਜਾਬੀ", english: "Punjabi" }, // globe — India/Pakistan
  te: { native: "తెలుగు", english: "Telugu", country: "in" },
  mr: { native: "मराठी", english: "Marathi", country: "in" },
  cs: { native: "Čeština", english: "Czech", country: "cz" },
  hu: { native: "Magyar", english: "Hungarian", country: "hu" },
  sv: { native: "Svenska", english: "Swedish", country: "se" },
  da: { native: "Dansk", english: "Danish", country: "dk" },
  am: { native: "አማርኛ", english: "Amharic", country: "et" },
  km: { native: "ខ្មែរ", english: "Khmer", country: "kh" },
  ne: { native: "नेपाली", english: "Nepali", country: "np" },
};

/** Right-to-left locales. `<html dir>` is driven off this. */
const RTL_LOCALES = new Set<string>(["ar", "fa", "ur", "he"]);

export function localeDir(locale: string): "ltr" | "rtl" {
  return RTL_LOCALES.has(locale) ? "rtl" : "ltr";
}

/** Type guard: is `value` one of our supported locales? */
export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/**
 * Pick the best supported locale from an Accept-Language header (used when the
 * visitor has no locale cookie yet). Falls back to {@link defaultLocale}.
 */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return defaultLocale;
  const wanted = acceptLanguage
    .split(",")
    .map((part) => part.split(";")[0]?.trim())
    .filter(Boolean) as string[];
  for (const raw of wanted) {
    const tag = raw.toLowerCase();
    // Exact match (case-insensitive), e.g. "zh-hant" → "zh-Hant".
    const exact = (locales as readonly string[]).find((l) => l.toLowerCase() === tag);
    if (exact) return exact as Locale;
    // Primary-subtag match, e.g. "es-MX" → "es".
    const primary = tag.split("-")[0];
    const hit = (locales as readonly string[]).find((l) => l === primary);
    if (hit) return hit as Locale;
  }
  return defaultLocale;
}

/** The language a chat reply should default to, named for the model prompt. */
export function localeEnglishName(locale: string): string {
  return isLocale(locale) ? localeMeta[locale].english : "English";
}
