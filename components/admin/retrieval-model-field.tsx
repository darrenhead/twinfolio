"use client";

import * as React from "react";
import { Check, Loader2 } from "lucide-react";

import { useConfigEditor } from "@/app/admin/_lib";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { fieldControlClass } from "@/components/onboarding/fields";
import { cn } from "@/lib/utils";

/**
 * Curated Gemini models for File Search retrieval. The "-latest" aliases are
 * deliberate — they auto-track Google's current model and won't 404 the way a
 * pinned id (e.g. gemini-2.5-flash) does when it's retired.
 */
const RETRIEVAL_MODELS = [
  { id: "gemini-flash-lite-latest", label: "Gemini Flash-Lite (latest)", hint: "Recommended for retrieval — fastest + cheapest (we only need the matched passages, not a polished answer)" },
  { id: "gemini-flash-latest", label: "Gemini Flash (latest)", hint: "Higher quality, but can be slower under load" },
  { id: "gemini-pro-latest", label: "Gemini Pro (latest)", hint: "Highest quality, slowest" },
] as const;

const CUSTOM = "__custom__";

/**
 * Editable picker for `config.rag.retrievalModel` — the GEMINI model that runs
 * the File Search tool to fetch your corpus passages. This is intentionally
 * separate from the OpenRouter chat model: File Search is a Gemini feature, so
 * retrieval must use Gemini; the retrieved passages are then handed to whatever
 * OpenRouter model answers the visitor.
 */
export function RetrievalModelField() {
  const { config, setConfig, state, error, save } = useConfigEditor();
  const [forceCustom, setForceCustom] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);

  if (!config) {
    return <p className="text-muted-foreground text-sm">Loading…</p>;
  }

  const current = config.rag.retrievalModel ?? "";
  const isPreset = RETRIEVAL_MODELS.some((m) => m.id === current);
  const showCustom = forceCustom || (current !== "" && !isPreset);
  const selectValue = showCustom ? CUSTOM : isPreset ? current : "gemini-flash-lite-latest";
  const activeHint = RETRIEVAL_MODELS.find((m) => m.id === current)?.hint;

  const setModel = (next: string) => {
    setConfig({ ...config, rag: { ...config.rag, retrievalModel: next } });
    setDirty(true);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="retrieval-model">Memory retrieval model · Gemini</Label>
        <p className="text-muted-foreground text-xs leading-relaxed">
          The Gemini model that searches your corpus via File Search and returns the matching
          passages. It&rsquo;s separate from your chat model — File Search is Gemini-only, so this is
          always Gemini; your OpenRouter chat model then answers using what it finds.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <select
          id="retrieval-model"
          value={selectValue}
          onChange={(e) => {
            const v = e.target.value;
            if (v === CUSTOM) {
              setForceCustom(true);
            } else {
              setForceCustom(false);
              setModel(v);
            }
          }}
          className={cn(fieldControlClass, "h-11 sm:max-w-xs")}
        >
          {RETRIEVAL_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
          <option value={CUSTOM}>Custom…</option>
        </select>

        {showCustom ? (
          <input
            type="text"
            value={current}
            onChange={(e) => setModel(e.target.value)}
            placeholder="gemini-…"
            spellCheck={false}
            className={cn(fieldControlClass, "h-11 font-mono text-xs sm:flex-1")}
          />
        ) : null}

        <Button
          type="button"
          onClick={async () => {
            const ok = await save();
            if (ok) setDirty(false);
          }}
          disabled={!dirty || state === "saving"}
          className="shrink-0"
        >
          {state === "saving" ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Saving
            </>
          ) : state === "saved" && !dirty ? (
            <>
              <Check className="size-4" aria-hidden />
              Saved
            </>
          ) : (
            "Save"
          )}
        </Button>
      </div>

      {!showCustom && activeHint ? (
        <p className="text-muted-foreground/80 text-xs">{activeHint}</p>
      ) : null}
      {state === "error" && error ? <p className="text-destructive text-xs">{error}</p> : null}
      <p className="text-muted-foreground/70 text-[11px]">
        Tip: the <code className="font-mono">-latest</code> aliases auto-track Google&rsquo;s current
        model, so they won&rsquo;t break when a dated id (like{" "}
        <code className="font-mono">gemini-2.5-flash</code>) is retired.
      </p>
    </div>
  );
}
