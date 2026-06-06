// ─────────────────────────────────────────────────────────────────────────────
// i18n config — the SINGLE source of truth for the app's UI languages.
//
// To add a language:
//   1. add its code to `locales` below,
//   2. add a `localeMeta` entry (native + English name),
//   3. create `messages/<code>.json` (copy en.json and translate the values).
// That's it — the picker, the cookie negotiation and the provider pick it up.
//
// Locale is carried in a COOKIE, never in the URL: /projects/foo stays
// /projects/foo in every language (no /en/ prefix). See i18n/request.ts.
// ─────────────────────────────────────────────────────────────────────────────

/** UI locales, ordered roughly by global speaker count. `en` is the source. */
export const locales = [
  "en",
  "es",
  "zh",
  "hi",
  "pt",
  "fr",
  "de",
  "ja",
  "ko",
  "ru",
  "it",
] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** Cookie that carries the chosen UI locale (read in i18n/request.ts). */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** Display names for the language picker: the language in its own script + EN. */
export const localeMeta: Record<Locale, { native: string; english: string }> = {
  en: { native: "English", english: "English" },
  es: { native: "Español", english: "Spanish" },
  zh: { native: "中文", english: "Chinese" },
  hi: { native: "हिन्दी", english: "Hindi" },
  pt: { native: "Português", english: "Portuguese" },
  fr: { native: "Français", english: "French" },
  de: { native: "Deutsch", english: "German" },
  ja: { native: "日本語", english: "Japanese" },
  ko: { native: "한국어", english: "Korean" },
  ru: { native: "Русский", english: "Russian" },
  it: { native: "Italiano", english: "Italian" },
};

/** Right-to-left locales. None yet — adding Arabic/Hebrew later is one entry
 *  here plus a directional-CSS pass. `<html dir>` is driven off this. */
const RTL_LOCALES = new Set<string>([]);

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
    .map((part) => part.split(";")[0]?.trim().toLowerCase())
    .filter(Boolean) as string[];
  for (const tag of wanted) {
    const primary = tag.split("-")[0];
    const hit = (locales as readonly string[]).find((l) => l === tag || l === primary);
    if (hit) return hit as Locale;
  }
  return defaultLocale;
}

/** The language a chat reply should default to, named for the model prompt. */
export function localeEnglishName(locale: string): string {
  return isLocale(locale) ? localeMeta[locale].english : "English";
}
