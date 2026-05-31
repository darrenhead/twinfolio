import { DEFAULT_SHADOW, type ThemeMode, type ThemePayload } from "./schema";
import { shadowSetForPreset } from "./shadows";

/**
 * Write a theme's CSS variables to a *scoped* element so the studio chrome
 * (panels, controls) keeps using the site's own theme while the preview shows
 * whatever the user is editing.
 *
 * Inline styles on the wrapper beat the `:root`/`.dark` rules in the site's
 * `globals.css` cascade, so this works correctly even when the site is in dark
 * mode and the preview is set to light (and vice versa). The wrapper also
 * receives a `.dark` class when the preview mode is dark, so any `dark:`
 * Tailwind variants used inside the preview blocks resolve against the
 * preview's mode rather than the site's.
 */
export function applyThemeToElement(
  element: HTMLElement,
  payload: ThemePayload,
  mode: ThemeMode,
): void {
  const tokens = payload[mode];

  for (const [key, value] of Object.entries(tokens)) {
    element.style.setProperty(`--${key}`, value);
  }

  // Meta tokens: fonts + radius + letter-spacing. `shadow` is expanded below
  // into its own `--shadow-*` vars, so skip the raw preset name here.
  for (const [key, value] of Object.entries(payload.theme)) {
    if (key === "shadow") continue;
    element.style.setProperty(`--${key}`, String(value));
  }
  element.style.letterSpacing = payload.theme["letter-spacing"] ?? "0em";

  // Shadow preset expands to a set of `--shadow-*` vars so Tailwind v4's
  // `shadow-sm`/`shadow-md`/etc. utilities in the preview pick up the right
  // values automatically.
  const shadows = shadowSetForPreset(payload.theme.shadow ?? DEFAULT_SHADOW);
  for (const [key, value] of Object.entries(shadows)) {
    element.style.setProperty(`--${key}`, value);
  }

  if (mode === "dark") {
    element.classList.add("dark");
  } else {
    element.classList.remove("dark");
  }
}

/**
 * Apply a draft theme to the WHOLE document (`<html>`) so the entire app —
 * sidebar, admin chrome, every page — re-themes live while the Theme Studio is
 * open. Returns a cleanup that restores the original inline vars + `.dark`
 * state, so leaving the studio falls back to the saved `app/theme.css`.
 *
 * This is the "see it on your real site" preview: randomize/edit and the app
 * itself updates, not just a sandbox pane.
 */
export function applyThemeToDocument(payload: ThemePayload, mode: ThemeMode): () => void {
  if (typeof document === "undefined") return () => {};
  const root = document.documentElement;
  const tokens = payload[mode];
  const shadows = shadowSetForPreset(payload.theme.shadow ?? DEFAULT_SHADOW);

  // Collect every var we're about to override.
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(tokens)) vars[`--${k}`] = v;
  for (const [k, v] of Object.entries(payload.theme)) {
    if (k !== "shadow") vars[`--${k}`] = String(v);
  }
  for (const [k, v] of Object.entries(shadows)) vars[`--${k}`] = v;

  // Snapshot the originals so we can restore exactly on cleanup.
  const original: Record<string, string> = {};
  for (const prop of Object.keys(vars)) original[prop] = root.style.getPropertyValue(prop);
  const originalLetter = root.style.letterSpacing;
  const hadDark = root.classList.contains("dark");

  for (const [prop, val] of Object.entries(vars)) root.style.setProperty(prop, val);
  root.style.letterSpacing = payload.theme["letter-spacing"] ?? "0em";
  if (mode === "dark") root.classList.add("dark");
  else root.classList.remove("dark");

  return () => {
    for (const [prop, orig] of Object.entries(original)) {
      if (orig) root.style.setProperty(prop, orig);
      else root.style.removeProperty(prop);
    }
    root.style.letterSpacing = originalLetter;
    if (hadDark) root.classList.add("dark");
    else root.classList.remove("dark");
  };
}
