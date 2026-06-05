// ─────────────────────────────────────────────────────────────────────────────
// brand.ts — resolve how the brand mark renders, in ONE place, so the public
// sidebar, the admin sidebar, and the favicon/PWA icons all agree.
//
// The owner picks a `site.logoStyle` in Branding; this turns that choice (plus
// the available logo/photo) into a concrete render instruction. Pure + sync.
// ─────────────────────────────────────────────────────────────────────────────
import type { TwinfolioConfig } from "@/lib/config/schema";

// ─────────────────────────────────────────────────────────────────────────────
// Twinfolio project identity — used by the "Powered by" credit badge and the
// legal pages. When you publish a project home (a twinfolio.dev landing or your
// GitHub repo), point TWINFOLIO_URL at it: this is the single source of truth,
// so the badge link updates everywhere in one edit.
// ─────────────────────────────────────────────────────────────────────────────

/** The open-source template this site is built on. */
export const TWINFOLIO_NAME = "Twinfolio";

/** Where the "Powered by Twinfolio" badge + legal links point. One-line swap. */
export const TWINFOLIO_URL = "https://github.com/darrenhead/twinfolio";

/** What the brand mark should render as. */
export type BrandMarkResolved =
  | { kind: "wordmark" }
  | { kind: "image"; src: string }
  | { kind: "monogram" };

/**
 * Resolve the brand mark from the owner's chosen style, degrading to the
 * wordmark when the chosen source is missing (e.g. "photo" with no avatar).
 */
export function resolveBrandMark(
  site: TwinfolioConfig["site"],
  persona: TwinfolioConfig["persona"],
): BrandMarkResolved {
  switch (site.logoStyle) {
    case "upload":
      return site.logo ? { kind: "image", src: site.logo } : { kind: "wordmark" };
    case "photo":
      return persona.avatar ? { kind: "image", src: persona.avatar } : { kind: "wordmark" };
    case "monogram":
      return { kind: "monogram" };
    case "wordmark":
    default:
      return { kind: "wordmark" };
  }
}

/**
 * Best brand image for favicons / apple-touch / PWA icons: the uploaded logo if
 * present, else the persona photo, else null (no custom icon). Independent of
 * `logoStyle` — an icon should use whatever real image exists.
 */
export function resolveIconSource(
  site: TwinfolioConfig["site"],
  persona: TwinfolioConfig["persona"],
): string | null {
  return site.logo || persona.avatar || null;
}
