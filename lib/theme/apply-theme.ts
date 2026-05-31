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
