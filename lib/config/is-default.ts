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

/**
 * True when the config still carries the shipped example persona — i.e. the
 * owner hasn't set their own name yet (it's blank or still the default).
 */
export function isUnconfigured(config: TwinfolioConfig): boolean {
  const name = config.persona.name.trim();
  return name === "" || name === DEFAULT_CONFIG.persona.name;
}
