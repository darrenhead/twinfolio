// ─────────────────────────────────────────────────────────────────────────────
// "Is this still the shipped example?" detector.
//
// A fresh clone ships with the example persona (`DEFAULT_CONFIG.persona.name`).
// We use this to decide whether to auto-show the `/welcome` onboarding wizard —
// once the owner has set a real name, the site is "theirs" and we stop nudging.
//
// Pure + env-free: only compares against the bundled DEFAULT_CONFIG, so it is
// safe to call from any server context.
// ─────────────────────────────────────────────────────────────────────────────
import { DEFAULT_CONFIG, type TwinfolioConfig } from "@/lib/config/schema";

/** The example persona shipped in twinfolio.json (the "demo" owner). A fresh
 *  clone carries this until the owner makes the site theirs. */
export const EXAMPLE_PERSONA_NAME = "Dr. Lena Hoffmann";

/** Names that mean "not yet configured": blank, the schema placeholder
 *  ("Your Name"), or the shipped twinfolio.json example. NOTE: the example in
 *  twinfolio.json differs from DEFAULT_CONFIG, so both must be listed. */
const PLACEHOLDER_NAMES = new Set([
  "",
  DEFAULT_CONFIG.persona.name.trim(),
  EXAMPLE_PERSONA_NAME,
]);

/**
 * True when the config still carries the shipped example persona — i.e. the
 * owner hasn't set their own name yet (blank, the schema placeholder, or the
 * bundled example). Drives the first-run `/` → `/welcome` auto-redirect and the
 * blank-start of the onboarding wizard.
 */
export function isUnconfigured(config: TwinfolioConfig): boolean {
  return PLACEHOLDER_NAMES.has(config.persona.name.trim());
}
