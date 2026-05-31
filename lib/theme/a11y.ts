import { converter, parse, wcagContrast, type Oklch } from "culori";

import type { ColorToken, ThemeMode, ThemePayload, ThemeTokens } from "./schema";

/**
 * WCAG-based accessibility audit + auto-fix for a theme payload (ported from
 * darrenhead.com's Theme Studio).
 *
 * Every theme defines pairs of tokens that need a minimum contrast ratio to
 * meet WCAG 2.1:
 *   - TEXT pairs (foreground-on-surface): 4.5:1 for AA, 7:1 for AAA.
 *   - UI pairs (input/ring against background): 3:1 per WCAG 1.4.11.
 *
 * Pure functions — no React, no I/O.
 */

const toRgb = converter("rgb");
const toOklch = converter("oklch");

/**
 * Token pair categorized by what kind of contrast WCAG requires.
 *  - `text` — body text on a surface. 4.5:1 (AA) / 7:1 (AAA).
 *  - `ui` — pixels that identify a UI component (input outline, focus ring).
 *    3:1 per WCAG 1.4.11.
 *  - `ui-advisory` — decorative grouping borders. Scored against 3:1 for
 *    awareness but does NOT count against the overall score.
 */
export type PairKind = "text" | "ui" | "ui-advisory";

export type PairLevel = "AAA" | "AA" | "AA-Large" | "Fail" | "Advisory";

export type ContrastPair = {
  key: string;
  label: string;
  hint: string;
  kind: PairKind;
  fgToken: ColorToken;
  bgToken: ColorToken;
  fgValue: string;
  bgValue: string;
  ratio: number;
  threshold: number;
  thresholdAAA: number;
  level: PairLevel;
  passes: boolean;
};

export type ModeReport = {
  mode: ThemeMode;
  pairs: ContrastPair[];
  passing: number;
  passingUI: number;
  total: number;
  /** 0–100 score: percentage of (non-advisory) pairs at AA+. */
  score: number;
};

export type A11yReport = {
  light: ModeReport;
  dark: ModeReport;
  /** Worst-of-two so the badge surfaces the weaker mode. */
  overall: number;
};

type PairSpec = {
  key: string;
  label: string;
  hint: string;
  kind: PairKind;
  bg: ColorToken;
  fg: ColorToken;
};

const PAIR_SPECS: ReadonlyArray<PairSpec> = [
  // ─── Text pairs (need 4.5:1 AA) ──────────────────────────────────────────
  { key: "body", label: "Body text", hint: "Default page text on the canvas.", kind: "text", bg: "background", fg: "foreground" },
  { key: "card", label: "Card text", hint: "Text inside cards.", kind: "text", bg: "card", fg: "card-foreground" },
  { key: "popover", label: "Popover text", hint: "Dropdowns, tooltips, menus.", kind: "text", bg: "popover", fg: "popover-foreground" },
  { key: "primary", label: "Primary button", hint: "Label on the primary CTA.", kind: "text", bg: "primary", fg: "primary-foreground" },
  { key: "secondary", label: "Secondary button", hint: "Label on the secondary action.", kind: "text", bg: "secondary", fg: "secondary-foreground" },
  { key: "muted", label: "Muted text", hint: "Captions, helper text, timestamps.", kind: "text", bg: "muted", fg: "muted-foreground" },
  { key: "accent", label: "Accent surface", hint: "Hover states, soft callouts.", kind: "text", bg: "accent", fg: "accent-foreground" },
  { key: "destructive", label: "Destructive button", hint: "Delete / danger CTAs.", kind: "text", bg: "destructive", fg: "destructive-foreground" },
  { key: "sidebar", label: "Sidebar text", hint: "Nav labels in the sidebar.", kind: "text", bg: "sidebar", fg: "sidebar-foreground" },
  { key: "sidebar-primary", label: "Sidebar active item", hint: "Selected nav link.", kind: "text", bg: "sidebar-primary", fg: "sidebar-primary-foreground" },
  { key: "sidebar-accent", label: "Sidebar hover", hint: "Sidebar item hover state.", kind: "text", bg: "sidebar-accent", fg: "sidebar-accent-foreground" },

  // ─── UI element pairs (need 3:1 per WCAG 1.4.11) ─────────────────────────
  { key: "input", label: "Input outline", hint: "Field borders.", kind: "ui", bg: "background", fg: "input" },
  { key: "ring", label: "Focus ring", hint: "Keyboard focus indicator.", kind: "ui", bg: "background", fg: "ring" },
  { key: "sidebar-ring", label: "Sidebar focus ring", hint: "Keyboard focus on sidebar items.", kind: "ui", bg: "sidebar", fg: "sidebar-ring" },

  // Advisory — flagged at 3:1 but doesn't fail the score.
  { key: "border", label: "Border", hint: "Decorative card/group borders. WCAG advisory.", kind: "ui-advisory", bg: "background", fg: "border" },
  { key: "sidebar-border", label: "Sidebar border", hint: "Decorative sidebar dividers. WCAG advisory.", kind: "ui-advisory", bg: "sidebar", fg: "sidebar-border" },
];

const THRESHOLDS = {
  textAA: 4.5,
  textAAA: 7,
  textLargeAA: 3,
  uiAA: 3,
  uiAAA: 4.5,
} as const;

function gradePair(ratio: number, kind: PairKind): PairLevel {
  if (kind === "ui") {
    if (ratio >= THRESHOLDS.uiAAA) return "AAA";
    if (ratio >= THRESHOLDS.uiAA) return "AA";
    return "Fail";
  }
  if (kind === "ui-advisory") {
    if (ratio >= THRESHOLDS.uiAAA) return "AAA";
    if (ratio >= THRESHOLDS.uiAA) return "AA";
    return "Advisory";
  }
  if (ratio >= THRESHOLDS.textAAA) return "AAA";
  if (ratio >= THRESHOLDS.textAA) return "AA";
  if (ratio >= THRESHOLDS.textLargeAA) return "AA-Large";
  return "Fail";
}

function thresholdFor(kind: PairKind): { aa: number; aaa: number } {
  return kind === "text"
    ? { aa: THRESHOLDS.textAA, aaa: THRESHOLDS.textAAA }
    : { aa: THRESHOLDS.uiAA, aaa: THRESHOLDS.uiAAA };
}

/**
 * Composite a (possibly translucent) foreground over an opaque background to
 * get the color a viewer actually sees. Matters because shadcn dark borders
 * are like `oklch(1 0 0 / 10%)` — culori's `wcagContrast` strips alpha and
 * would otherwise over-credit them.
 */
function compositeOverBg(fg: string, bg: string): string | object {
  const fgParsed = parse(fg);
  if (!fgParsed) return fg;
  const alpha = fgParsed.alpha ?? 1;
  if (alpha >= 0.999) return fg;
  const bgParsed = parse(bg);
  if (!bgParsed) return fg;
  const fgRgb = toRgb(fgParsed);
  const bgRgb = toRgb(bgParsed);
  if (!fgRgb || !bgRgb) return fg;
  return {
    mode: "rgb" as const,
    r: fgRgb.r * alpha + bgRgb.r * (1 - alpha),
    g: fgRgb.g * alpha + bgRgb.g * (1 - alpha),
    b: fgRgb.b * alpha + bgRgb.b * (1 - alpha),
  };
}

/**
 * Contrast ratio between two color values, compositing translucent
 * foregrounds onto the background first. Returns 1.0 on any parse failure so
 * the pair shows up as a clear "Fail" rather than silently dropping out.
 */
export function contrastRatio(fg: string, bg: string): number {
  try {
    const composited = compositeOverBg(fg, bg);
    const r = wcagContrast(composited as Parameters<typeof wcagContrast>[0], bg);
    return Number.isFinite(r) ? r : 1;
  } catch {
    return 1;
  }
}

function auditMode(tokens: ThemeTokens, mode: ThemeMode): ModeReport {
  const pairs: ContrastPair[] = PAIR_SPECS.map((spec) => {
    const fgValue = tokens[spec.fg];
    const bgValue = tokens[spec.bg];
    const ratio = contrastRatio(fgValue, bgValue);
    const { aa, aaa } = thresholdFor(spec.kind);
    const level = gradePair(ratio, spec.kind);
    return {
      key: spec.key,
      label: spec.label,
      hint: spec.hint,
      kind: spec.kind,
      fgToken: spec.fg,
      bgToken: spec.bg,
      fgValue,
      bgValue,
      ratio,
      threshold: aa,
      thresholdAAA: aaa,
      level,
      passes: spec.kind === "ui-advisory" || level === "AAA" || level === "AA",
    };
  });

  const scored = pairs.filter((p) => p.kind !== "ui-advisory");
  const passing = scored.filter((p) => p.passes).length;
  const passingUI = pairs.filter((p) => p.kind === "ui" && p.passes).length;
  const total = scored.length;
  const score = total === 0 ? 100 : Math.round((passing / total) * 100);

  return { mode, pairs, passing, passingUI, total, score };
}

/**
 * Run the full audit over a theme payload. Light + dark scored independently;
 * `overall` is the worst-of-two so the badge highlights the weaker side.
 */
export function auditTheme(payload: ThemePayload): A11yReport {
  const light = auditMode(payload.light, "light");
  const dark = auditMode(payload.dark, "dark");
  const overall = Math.min(light.score, dark.score);
  return { light, dark, overall };
}

/** Color buckets for a score badge. */
export function scoreSeverity(score: number): "good" | "warn" | "bad" {
  if (score >= 90) return "good";
  if (score >= 70) return "warn";
  return "bad";
}

// ───────────────────────────────────────────────────────────────────────────
// Auto-fix — binary/linear L search preserving hue + chroma to hit AA.
// ───────────────────────────────────────────────────────────────────────────

export type FixChange = {
  mode: ThemeMode;
  token: ColorToken;
  before: string;
  after: string;
  ratioBefore: number;
  ratioAfter: number;
};

export type AutoFixResult = {
  payload: ThemePayload;
  changes: FixChange[];
};

/** Small buffer over threshold so numeric jitter doesn't re-fail a fix. */
const FIX_BUFFER = 0.15;

/** Backgrounds at/above this chroma are "saturated" — text snaps to a neutral
 *  extreme rather than crawling through a muddy mid-tone. */
const SATURATED_BG_CHROMA = 0.05;

function buildOklchString(L: number, c: number, h: number, alpha: number): string {
  const lp = Math.max(0, Math.min(1, L)).toFixed(3);
  const cp = Number(c.toFixed(4));
  const hp = Number(h.toFixed(3));
  if (alpha >= 0.999) return `oklch(${lp} ${cp} ${hp})`;
  const ap = Math.round(alpha * 100);
  return `oklch(${lp} ${cp} ${hp} / ${ap}%)`;
}

function parseOklch(value: string): Oklch | null {
  const parsed = parse(value);
  if (!parsed) return null;
  const ok = toOklch(parsed) as Oklch | undefined;
  if (!ok || !Number.isFinite(ok.l)) return null;
  return ok;
}

/** L-only nudge — walks lightness up/down until contrast hits target,
 *  preserving hue + chroma. */
function nudgeLOnly(fg: string, bg: string, target: number): string | null {
  const ok = parseOklch(fg);
  if (!ok) return null;
  const c = ok.c ?? 0;
  const h: number = typeof ok.h === "number" && Number.isFinite(ok.h) ? ok.h : 0;
  const alpha = ok.alpha ?? 1;
  const startL = ok.l;

  for (let step = 1; step <= 200; step++) {
    const delta = step * 0.005;
    for (const L of [startL - delta, startL + delta]) {
      if (L < 0 || L > 1) continue;
      const candidate = buildOklchString(L, c, h, alpha);
      if (contrastRatio(candidate, bg) >= target) return candidate;
    }
  }
  return null;
}

/** Snap to a neutral extreme in the direction the designer chose. */
function snapToNeutralPreservingDirection(fg: string, bg: string, target: number): string | null {
  const ok = parseOklch(fg);
  if (!ok) return null;
  const alpha = ok.alpha ?? 1;
  const originallyDark = ok.l < 0.5;
  const candidate = originallyDark
    ? buildOklchString(0.145, 0, 0, alpha)
    : buildOklchString(0.985, 0, 0, alpha);
  return contrastRatio(candidate, bg) >= target ? candidate : null;
}

/** Last-resort fg fix: try both neutral extremes, pick whichever passes. */
function snapToNeutralForced(fg: string, bg: string, target: number): string | null {
  const ok = parseOklch(fg);
  if (!ok) return null;
  const alpha = ok.alpha ?? 1;
  const dark = buildOklchString(0.145, 0, 0, alpha);
  const light = buildOklchString(0.985, 0, 0, alpha);
  const dr = contrastRatio(dark, bg);
  const lr = contrastRatio(light, bg);
  const originallyDark = ok.l < 0.5;
  if (originallyDark) {
    if (dr >= target) return dark;
    if (lr >= target) return light;
  } else {
    if (lr >= target) return light;
    if (dr >= target) return dark;
  }
  return dr >= lr ? dark : light;
}

/** bg tokens safe to darken/lighten (canonical surfaces excluded). */
const ADJUSTABLE_BG_TOKENS = new Set<ColorToken>([
  "primary",
  "secondary",
  "accent",
  "destructive",
  "muted",
  "sidebar-primary",
  "sidebar-accent",
]);

function adjustBgForFg(
  fgValue: string,
  bgValue: string,
  bgToken: ColorToken,
  target: number,
): string | null {
  if (!ADJUSTABLE_BG_TOKENS.has(bgToken)) return null;
  const fgOk = parseOklch(fgValue);
  const bgOk = parseOklch(bgValue);
  if (!fgOk || !bgOk) return null;

  const bgC = bgOk.c ?? 0;
  const bgH: number = typeof bgOk.h === "number" && Number.isFinite(bgOk.h) ? bgOk.h : 0;
  const bgAlpha = bgOk.alpha ?? 1;
  const startBgL = bgOk.l;

  const fgIsLight = fgOk.l > 0.5;
  const direction = fgIsLight ? -1 : 1;

  for (let step = 1; step <= 200; step++) {
    const newL = Math.max(0, Math.min(1, startBgL + step * 0.005 * direction));
    const candidate = buildOklchString(newL, bgC, bgH, bgAlpha);
    if (contrastRatio(fgValue, candidate) >= target) return candidate;
    if (fgIsLight && newL <= 0.05) break;
    if (!fgIsLight && newL >= 0.95) break;
  }
  return null;
}

type PairFixOutcome = {
  changedToken: ColorToken;
  before: string;
  after: string;
  ratioBefore: number;
  ratioAfter: number;
};

function fixPair(tokens: ThemeTokens, spec: PairSpec, target: number): PairFixOutcome | null {
  const fg = tokens[spec.fg];
  const bg = tokens[spec.bg];
  const ratioBefore = contrastRatio(fg, bg);

  // 1. Preserve fg direction.
  const bgOk = parseOklch(bg);
  const bgChroma = bgOk?.c ?? 0;
  const useSnap = spec.kind === "text" && bgChroma >= SATURATED_BG_CHROMA;

  if (useSnap) {
    const snapped = snapToNeutralPreservingDirection(fg, bg, target);
    if (snapped && snapped !== fg) {
      return { changedToken: spec.fg, before: fg, after: snapped, ratioBefore, ratioAfter: contrastRatio(snapped, bg) };
    }
  } else {
    const nudged = nudgeLOnly(fg, bg, target);
    if (nudged && nudged !== fg) {
      return { changedToken: spec.fg, before: fg, after: nudged, ratioBefore, ratioAfter: contrastRatio(nudged, bg) };
    }
  }

  // 2. Adjust bg (text pairs on accent surfaces only).
  if (spec.kind === "text") {
    const adjustedBg = adjustBgForFg(fg, bg, spec.bg, target);
    if (adjustedBg && adjustedBg !== bg) {
      return { changedToken: spec.bg, before: bg, after: adjustedBg, ratioBefore, ratioAfter: contrastRatio(fg, adjustedBg) };
    }
  }

  // 3. Forced fg flip.
  if (useSnap) {
    const forced = snapToNeutralForced(fg, bg, target);
    if (forced && forced !== fg) {
      return { changedToken: spec.fg, before: fg, after: forced, ratioBefore, ratioAfter: contrastRatio(forced, bg) };
    }
  }

  return null;
}

function fixMode(tokens: ThemeTokens, mode: ThemeMode): { tokens: ThemeTokens; changes: FixChange[] } {
  const next: ThemeTokens = { ...tokens };
  const changes: FixChange[] = [];
  const fixable = PAIR_SPECS.filter((p) => p.kind !== "ui-advisory");

  for (const spec of fixable) {
    const bg = next[spec.bg];
    const fg = next[spec.fg];
    const ratio = contrastRatio(fg, bg);
    const { aa } = thresholdFor(spec.kind);
    if (ratio >= aa) continue;

    const target = aa + FIX_BUFFER;
    const outcome = fixPair(next, spec, target);
    if (!outcome) continue;

    next[outcome.changedToken] = outcome.after;
    changes.push({
      mode,
      token: outcome.changedToken,
      before: outcome.before,
      after: outcome.after,
      ratioBefore: outcome.ratioBefore,
      ratioAfter: outcome.ratioAfter,
    });
  }
  return { tokens: next, changes };
}

/**
 * Walk both modes and nudge the L channel of every failing fg (or, for
 * saturated accents, the bg) until each pair hits AA + a small buffer. Hue +
 * chroma + alpha preserved so brand identity stays. Advisory pairs are not
 * touched. Returns a new payload + the list of changes.
 */
export function autoFixToAA(payload: ThemePayload): AutoFixResult {
  const light = fixMode(payload.light, "light");
  const dark = fixMode(payload.dark, "dark");
  return {
    payload: { ...payload, light: light.tokens, dark: dark.tokens },
    changes: [...light.changes, ...dark.changes],
  };
}
