// Per-locale script fonts. The THEME owns the Latin brand typography; but
// non-Latin scripts (Arabic, Hebrew, Thai, Devanagari, Bengali, Tamil …) aren't
// covered by a Latin brand font, so we layer a script-appropriate Noto font
// IN FRONT of the theme font for the active locale's script. Latin glyphs
// (brand names, the owner's name) still render in the theme font.
//
// Optimized by SELECTION, not loaded for everyone: every script font is
// declared with `preload: false`, so the browser only downloads one when an
// element actually uses it — i.e. only when that locale is active. CJK
// (zh/ja/ko) is intentionally left to the excellent pre-installed system fonts
// (PingFang / Hiragino / Yu Gothic / Malgun / Noto CJK) — those are multi-MB to
// web-load, and every OS already ships them.

import {
  Noto_Sans_Arabic,
  Noto_Sans_Hebrew,
  Noto_Sans_Thai,
  Noto_Sans_Devanagari,
  Noto_Sans_Bengali,
  Noto_Sans_Tamil,
  Noto_Sans_Gurmukhi,
  Noto_Sans_Telugu,
  Noto_Sans_Ethiopic,
  Noto_Sans_Khmer,
} from "next/font/google";

const arabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-arabic",
  display: "swap",
  preload: false,
});
const hebrew = Noto_Sans_Hebrew({
  subsets: ["hebrew"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-hebrew",
  display: "swap",
  preload: false,
});
const thai = Noto_Sans_Thai({
  subsets: ["thai"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-thai",
  display: "swap",
  preload: false,
});
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-devanagari",
  display: "swap",
  preload: false,
});
const bengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-bengali",
  display: "swap",
  preload: false,
});
const tamil = Noto_Sans_Tamil({
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-tamil",
  display: "swap",
  preload: false,
});
const gurmukhi = Noto_Sans_Gurmukhi({
  subsets: ["gurmukhi"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-gurmukhi",
  display: "swap",
  preload: false,
});
const telugu = Noto_Sans_Telugu({
  subsets: ["telugu"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-telugu",
  display: "swap",
  preload: false,
});
const ethiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-ethiopic",
  display: "swap",
  preload: false,
});
const khmer = Noto_Sans_Khmer({
  subsets: ["khmer"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-script-khmer",
  display: "swap",
  preload: false,
});

/** Space-joined CSS-variable classes for every script font — applied to <html>
 *  so the vars exist; the files download only when referenced (preload:false). */
export const scriptFontVariables = [
  arabic,
  hebrew,
  thai,
  devanagari,
  bengali,
  tamil,
  gurmukhi,
  telugu,
  ethiopic,
  khmer,
]
  .map((f) => f.variable)
  .join(" ");

/** Locale → the leading script font variable (Arabic script covers ar/fa/ur). */
const SCRIPT_BY_LOCALE: Record<string, string> = {
  ar: "var(--font-script-arabic)",
  fa: "var(--font-script-arabic)",
  ur: "var(--font-script-arabic)",
  he: "var(--font-script-hebrew)",
  th: "var(--font-script-thai)",
  hi: "var(--font-script-devanagari)",
  mr: "var(--font-script-devanagari)",
  ne: "var(--font-script-devanagari)",
  bn: "var(--font-script-bengali)",
  ta: "var(--font-script-tamil)",
  pa: "var(--font-script-gurmukhi)",
  te: "var(--font-script-telugu)",
  am: "var(--font-script-ethiopic)",
  km: "var(--font-script-khmer)",
};

/**
 * `font-family` for `<body>` in the active locale: the script font first, then
 * the theme's `--font-sans` (so Latin text keeps the brand font). Returns
 * undefined for Latin/CJK locales, which just inherit the theme font + system
 * fallback.
 */
export function scriptFontFamily(locale: string): string | undefined {
  const script = SCRIPT_BY_LOCALE[locale];
  return script ? `${script}, var(--font-sans)` : undefined;
}
