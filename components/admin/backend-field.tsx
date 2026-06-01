"use client";

import * as React from "react";
import { Check, Loader2 } from "lucide-react";

import { useConfigEditor } from "@/app/admin/_lib";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { fieldControlClass } from "@/components/onboarding/fields";
import { cn } from "@/lib/utils";

type Backend = "local" | "filesearch" | "none";

const BACKENDS: { id: Backend; label: string; hint: string }[] = [
  {
    id: "local",
    label: "Local vectors (fast)",
    hint: "Sub-1s · embeddings in content/.vectors.json · no database. Best for a portfolio-sized corpus.",
  },
  {
    id: "filesearch",
    label: "Gemini File Search (managed)",
    hint: "Zero-infra · handles PDFs + large corpora · slower (runs an LLM generation per lookup).",
  },
  {
    id: "none",
    label: "Off (persona only)",
    hint: "No retrieval — the twin answers from its persona alone.",
  },
];

/**
 * Switch `config.rag.backend` from the admin. After saving, re-index below so
 * the chosen backend has data (local → builds content/.vectors.json; File Search
 * → uploads to the store).
 */
export function BackendField() {
  const { config, setConfig, state, save } = useConfigEditor();
  const [dirty, setDirty] = React.useState(false);

  if (!config) {
    return <p className="text-muted-foreground text-sm">Loading…</p>;
  }

  const current = config.rag.backend as Backend;
  const hint = BACKENDS.find((b) => b.id === current)?.hint;

  return (
    <div className="space-y-2">
      <Label htmlFor="rag-backend">Retrieval backend</Label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <select
          id="rag-backend"
          value={current}
          onChange={(e) => {
            setConfig({ ...config, rag: { ...config.rag, backend: e.target.value as Backend } });
            setDirty(true);
          }}
          className={cn(fieldControlClass, "h-11 sm:max-w-xs")}
        >
          {BACKENDS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </select>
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
      {hint ? <p className="text-muted-foreground/80 text-xs">{hint}</p> : null}
      {dirty ? (
        <p className="text-muted-foreground/70 text-[11px]">
          Save, then Re-index below so the new backend has data.
        </p>
      ) : null}
    </div>
  );
}
