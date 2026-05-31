"use client";

import * as React from "react";
import { Loader2, Check, Copy, Shuffle, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { auditTheme, autoFixToAA, scoreSeverity } from "@/lib/theme/a11y";
import { normalizeToOklch, toHex } from "@/lib/theme/color";
import { generateGlobalsCss } from "@/lib/theme/css-generator";
import { DEFAULT_PRESET, PRESETS, presetSwatches } from "@/lib/theme/presets";
import { randomizeTheme } from "@/lib/theme/randomize";
import {
  SHADOW_PRESETS,
  normalizeShadowPreset,
  type ColorToken,
  type ShadowPreset,
  type ThemeMode,
  type ThemePayload,
} from "@/lib/theme/schema";

import { PreviewFrame } from "./preview-frame";

// ─── Reducer ─────────────────────────────────────────────────────────────────
type State = { payload: ThemePayload; presetName: string };

type Action =
  | { type: "set-payload"; payload: ThemePayload; presetName?: string }
  | { type: "set-color"; mode: ThemeMode; token: ColorToken; value: string }
  | { type: "set-radius"; value: string }
  | { type: "set-shadow"; value: ShadowPreset };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "set-payload":
      return { payload: action.payload, presetName: action.presetName ?? "Custom" };
    case "set-color":
      return {
        presetName: "Custom",
        payload: {
          ...state.payload,
          [action.mode]: { ...state.payload[action.mode], [action.token]: action.value },
        },
      };
    case "set-radius":
      return {
        presetName: state.presetName,
        payload: { ...state.payload, theme: { ...state.payload.theme, radius: action.value } },
      };
    case "set-shadow":
      return {
        presetName: state.presetName,
        payload: { ...state.payload, theme: { ...state.payload.theme, shadow: action.value } },
      };
    default:
      return state;
  }
}

// Manual color knobs surfaced in the panel. `<input type="color">` is hex-only,
// so we display the token's hex and store the round-tripped oklch back.
const MANUAL_COLORS: ReadonlyArray<{ token: ColorToken; label: string }> = [
  { token: "primary", label: "Primary" },
  { token: "background", label: "Background" },
  { token: "accent", label: "Accent" },
];

const RADIUS_STEP = 0.0625; // rem
const RADIUS_MAX = 1.5; // rem

function radiusToSlider(radius: string): number {
  const rem = parseFloat(radius);
  if (!Number.isFinite(rem)) return 10;
  return Math.round(rem / RADIUS_STEP);
}

export function ThemeStudio() {
  const [state, dispatch] = React.useReducer(reducer, {
    payload: DEFAULT_PRESET.payload,
    presetName: DEFAULT_PRESET.name,
  });
  const [mode, setMode] = React.useState<ThemeMode>("light");
  const [saveState, setSaveState] = React.useState<"idle" | "saving" | "saved" | "error">("idle");
  const [copied, setCopied] = React.useState(false);
  const [vibe, setVibe] = React.useState("");
  const [generating, setGenerating] = React.useState(false);

  const { payload, presetName } = state;
  const audit = React.useMemo(() => auditTheme(payload), [payload]);
  const sev = scoreSeverity(audit.overall);

  // Hydrate from the LIVE theme.css so we edit (and re-save) the current theme
  // rather than silently overwriting it with a default preset on Apply & Save.
  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/theme")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { payload?: ThemePayload } | null) => {
        if (!cancelled && data?.payload) {
          dispatch({ type: "set-payload", payload: data.payload, presetName: "Current theme" });
        }
      })
      .catch(() => {
        /* keep the default preset already in state */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // ── Handlers ────────────────────────────────────────────────────────────
  function applyPreset(name: string) {
    const preset = PRESETS.find((p) => p.name === name);
    if (preset) dispatch({ type: "set-payload", payload: preset.payload, presetName: preset.name });
  }

  function onColorChange(token: ColorToken, hex: string) {
    const oklch = normalizeToOklch(hex) ?? hex;
    dispatch({ type: "set-color", mode, token, value: oklch });
  }

  function surprise() {
    const { payload: next, label } = randomizeTheme(payload);
    dispatch({ type: "set-payload", payload: next, presetName: label });
  }

  function fixA11y() {
    const { payload: next } = autoFixToAA(payload);
    dispatch({ type: "set-payload", payload: next, presetName: "Custom (AA-fixed)" });
  }

  async function save() {
    setSaveState("saving");
    try {
      const res = await fetch("/api/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setSaveState(res.ok ? "saved" : "error");
    } catch {
      setSaveState("error");
    }
    setTimeout(() => setSaveState("idle"), 2500);
  }

  async function copyGlobals() {
    try {
      await navigator.clipboard.writeText(generateGlobalsCss(payload));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — degrade silently */
    }
  }

  // Optional: vibe -> theme via /api/theme/generate. Degrades silently on any
  // failure (no key returns 503, etc.).
  async function generate() {
    if (!vibe.trim() || generating) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/theme/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vibe: vibe.trim(), currentPayload: payload }),
      });
      if (res.ok) {
        const data = (await res.json()) as { payload?: ThemePayload };
        if (data?.payload) {
          // Auto-fix to AA so a slightly-off generation still lands accessible.
          const { payload: fixed } = autoFixToAA(data.payload);
          dispatch({ type: "set-payload", payload: fixed, presetName: `Vibe: ${vibe.trim()}` });
        }
      }
    } catch {
      /* degrade silently */
    }
    setGenerating(false);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
      {/* ── Controls ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-5">
        {/* Preset picker */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>Theme</span>
              <span
                className="rounded-md px-2 py-0.5 text-xs font-medium"
                style={{
                  background:
                    sev === "good"
                      ? "var(--chart-2)"
                      : sev === "warn"
                        ? "var(--chart-4)"
                        : "var(--destructive)",
                  color: "var(--background)",
                }}
                title="WCAG AA score (worst of light/dark)"
              >
                A11y {audit.overall}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-2">
              {PRESETS.map((p) => {
                const active = presetName === p.name;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => applyPreset(p.name)}
                    className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                      active
                        ? "border-primary bg-accent text-accent-foreground"
                        : "border-border hover:bg-accent hover:text-accent-foreground"
                    }`}
                  >
                    <span className="font-medium">{p.name}</span>
                    <span className="flex gap-1">
                      {presetSwatches(p).map((c, i) => (
                        <span
                          key={i}
                          className="h-4 w-4 rounded-full border border-border"
                          style={{ background: c }}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>

            <Button type="button" variant="secondary" onClick={surprise}>
              <Shuffle /> Surprise me
            </Button>

            {audit.overall < 100 && (
              <Button type="button" variant="outline" onClick={fixA11y}>
                Auto-fix contrast to AA
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Mode + manual controls */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Editing</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="ts-mode">Dark mode</Label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{mode === "dark" ? "Dark" : "Light"}</span>
                <Switch
                  id="ts-mode"
                  checked={mode === "dark"}
                  onCheckedChange={(on) => setMode(on ? "dark" : "light")}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {MANUAL_COLORS.map(({ token, label }) => {
                const value = payload[mode][token];
                const hex = toHex(value) ?? "#000000";
                return (
                  <div key={token} className="flex items-center justify-between gap-3">
                    <Label htmlFor={`ts-${token}`} className="flex-1">
                      {label}
                    </Label>
                    <span className="font-mono text-xs text-muted-foreground">{hex}</span>
                    <input
                      id={`ts-${token}`}
                      type="color"
                      value={hex}
                      onChange={(e) => onColorChange(token, e.target.value)}
                      className="h-8 w-12 cursor-pointer rounded-md border border-border bg-transparent"
                      aria-label={`${label} color`}
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="ts-radius">Radius</Label>
                <span className="font-mono text-xs text-muted-foreground">{payload.theme.radius}</span>
              </div>
              <Slider
                id="ts-radius"
                value={radiusToSlider(payload.theme.radius)}
                min={0}
                max={Math.round(RADIUS_MAX / RADIUS_STEP)}
                step={1}
                onValueChange={(v) =>
                  dispatch({ type: "set-radius", value: `${(v * RADIUS_STEP).toFixed(4).replace(/\.?0+$/, "")}rem` })
                }
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label>Shadow</Label>
              <Tabs
                value={normalizeShadowPreset(payload.theme.shadow)}
                onValueChange={(v) => dispatch({ type: "set-shadow", value: normalizeShadowPreset(v) })}
              >
                <TabsList className="w-full">
                  {SHADOW_PRESETS.map((s) => (
                    <TabsTrigger key={s} value={s} className="flex-1 capitalize">
                      {s}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </CardContent>
        </Card>

        {/* Vibe generator (optional / best-effort) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Generate from a vibe</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex gap-2">
              <Input
                value={vibe}
                onChange={(e) => setVibe(e.target.value)}
                placeholder="e.g. warm editorial, neon terminal…"
                onKeyDown={(e) => {
                  if (e.key === "Enter") generate();
                }}
              />
              <Button type="button" variant="secondary" onClick={generate} disabled={generating || !vibe.trim()}>
                {generating ? <Loader2 className="animate-spin" /> : <Sparkles />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Needs an OpenRouter key. Without one this stays manual — pick a preset or use Surprise me.
            </p>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <Button type="button" onClick={save} disabled={saveState === "saving"}>
            {saveState === "saving" ? (
              <>
                <Loader2 className="animate-spin" /> Saving…
              </>
            ) : saveState === "saved" ? (
              <>
                <Check /> Saved to theme.css
              </>
            ) : saveState === "error" ? (
              "Save failed — try again"
            ) : (
              "Apply & Save"
            )}
          </Button>
          <Button type="button" variant="outline" onClick={copyGlobals}>
            {copied ? (
              <>
                <Check /> Copied
              </>
            ) : (
              <>
                <Copy /> Copy globals.css
              </>
            )}
          </Button>
        </div>
      </div>

      {/* ── Preview ──────────────────────────────────────────────────────── */}
      <div className="lg:sticky lg:top-6 lg:self-start">
        <PreviewFrame payload={payload} mode={mode} />
      </div>
    </div>
  );
}
