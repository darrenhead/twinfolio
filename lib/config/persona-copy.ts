// ─────────────────────────────────────────────────────────────────────────────
// Localizable persona copy helpers.
//
// `heroSubtitle` and `composerPlaceholder` are config values (the owner's
// voice), but the app ships generic ENGLISH defaults for them and onboarding
// freezes one into config when the owner leaves the field blank. A frozen
// default would then render verbatim in every UI language (a visitor browsing
// in Khmer would still see "What have you built recently?").
//
// So at render time we treat any value that is empty OR equal to a shipped
// default as "localizable" and swap in the translated string; a genuinely
// custom value (e.g. a persona-specific question) is kept exactly as written.
//
// Pure + client-safe: only reads the bundled English catalog and DEFAULT_CONFIG.
// ─────────────────────────────────────────────────────────────────────────────
import en from "@/messages/en.json";
import { DEFAULT_CONFIG } from "@/lib/config/schema";

const norm = (s: string) => s.trim();

/**
 * Shipped default composer placeholders. Includes the live UI default, the
 * onboarding preview/save defaults, and the example chat string that ships as
 * the demo seed — any of these means "no custom placeholder", so localize it.
 */
const COMPOSER_DEFAULTS = new Set(
  [
    "",
    en.chat.composer.placeholder,
    en.onboarding.preview.defaultComposerPlaceholder,
    en.onboarding.preview.recentChatExample,
    en.onboarding.save.defaultComposerPlaceholder,
  ].map(norm),
);

/**
 * Shipped default hero subtitles. The schema default and the onboarding/home
 * defaults differ only by apostrophe glyph, so include every variant.
 */
const HERO_DEFAULTS = new Set(
  [
    "",
    DEFAULT_CONFIG.persona.heroSubtitle,
    en.home.defaultHeroSubtitle,
    en.onboarding.save.defaultHeroSubtitle,
  ].map(norm),
);

/** True when the composer placeholder is unset or a shipped default → localize. */
export function isDefaultComposerPlaceholder(value?: string): boolean {
  return COMPOSER_DEFAULTS.has(norm(value ?? ""));
}

/** True when the hero subtitle is unset or a shipped default → localize. */
export function isDefaultHeroSubtitle(value?: string): boolean {
  return HERO_DEFAULTS.has(norm(value ?? ""));
}
