"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useThemeStudio } from "@/components/theme-studio/theme-context";
import { autoFixToAA } from "@/lib/theme/a11y";
import type { ThemePayload } from "@/lib/theme/schema";

/**
 * Vibe → theme generator. POSTs `{ vibe }` to /api/theme/generate; on a
 * `{ payload }` response it runs the WCAG auto-fixer (so a slightly-off
 * generation still lands AA) and dispatches it.
 *
 * Degrades silently: with no OpenRouter key the route returns 503 `demo`, and
 * we surface a small "needs a key" note instead of an error. SIMPLE — no
 * streaming.
 */
const SUGGESTIONS = [
  "warm editorial, cream + clay",
  "neon terminal, dark",
  "calm clinical SaaS",
  "playful pastel startup",
];

export function GeneratePanel() {
  const { dispatch } = useThemeStudio();
  const [vibe, setVibe] = useState("");
  const [generating, setGenerating] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);

  async function generate() {
    const trimmed = vibe.trim();
    if (!trimmed || generating) return;
    setGenerating(true);
    setNeedsKey(false);
    try {
      const res = await fetch("/api/theme/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vibe: trimmed }),
      });

      if (res.status === 503) {
        // No OpenRouter key configured — demo mode. Degrade quietly.
        setNeedsKey(true);
        return;
      }
      if (!res.ok) {
        toast.error("Couldn't generate a theme — try a different vibe.");
        return;
      }

      const data = (await res.json()) as { payload?: ThemePayload };
      if (data?.payload) {
        const { payload: fixed } = autoFixToAA(data.payload);
        dispatch({ type: "set-payload", payload: fixed, presetName: `Vibe: ${trimmed}` });
        toast.success("Theme generated", { description: "Auto-fixed to AA." });
      }
    } catch {
      toast.error("Network error — couldn't generate.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-foreground/80">
          Generate from a vibe
        </h3>
        <p className="text-[11px] text-muted-foreground">
          Describe the feeling you want — colors, mood, density — and the model
          drafts a full light + dark theme.
        </p>
      </div>

      <Textarea
        value={vibe}
        onChange={(event) => setVibe(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            void generate();
          }
        }}
        placeholder="e.g. warm editorial magazine, cream paper, deep ink, a single amber accent"
        className="min-h-24 resize-none"
      />

      <div className="flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setVibe(s)}
            className="rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {s}
          </button>
        ))}
      </div>

      <Button type="button" onClick={() => void generate()} disabled={generating || !vibe.trim()}>
        {generating ? (
          <>
            <Loader2 className="size-4 animate-spin" /> Generating…
          </>
        ) : (
          <>
            <Sparkles className="size-4" /> Generate theme
          </>
        )}
      </Button>

      {needsKey ? (
        <p className="rounded-md border border-dashed border-border/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
          AI generation needs an <code className="font-mono">OPENROUTER_API_KEY</code>.
          Without one this stays manual — pick a preset, hit Randomize, or edit
          tokens directly.
        </p>
      ) : (
        <p className="text-[10px] text-muted-foreground">⌘/Ctrl + Enter to generate.</p>
      )}
    </div>
  );
}
