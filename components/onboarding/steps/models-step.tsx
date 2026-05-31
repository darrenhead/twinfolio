"use client";

import * as React from "react";
import { Check, Loader2, Search, Wrench } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Structural shape of a row from GET /api/models (no cross-package import). */
type ModelRow = {
  id: string;
  name: string;
  contextLength: number | null;
  promptPerM: number | null;
  completionPerM: number | null;
  supportsTools: boolean;
};

type ModelPresets = {
  cheap: string | null;
  balanced: string | null;
  best: string | null;
};

type ModelsResponse = {
  models?: ModelRow[];
  presets?: ModelPresets;
  error?: string;
};

type PresetKey = "cheap" | "balanced" | "best";

const PRESET_META: { key: PresetKey; label: string; hint: string }[] = [
  { key: "cheap", label: "Cheap", hint: "Lowest cost, high volume" },
  { key: "balanced", label: "Balanced", hint: "Everyday default" },
  { key: "best", label: "Best", hint: "Flagship quality" },
];

function formatPrice(perM: number | null): string {
  if (perM == null) return "—";
  if (perM === 0) return "Free";
  return `$${perM >= 1 ? perM.toFixed(2) : perM.toFixed(3)}/1M`;
}

/**
 * Models step — fetches the OpenRouter catalog and lets the owner pick the
 * default model plus the cheap/balanced/best presets. Degrades to a read-only
 * view of the current config if the fetch fails or returns nothing.
 */
export function ModelsStep({ draft, update }: StepProps) {
  const [models, setModels] = React.useState<ModelRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [failed, setFailed] = React.useState(false);
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    let active = true;
    fetch("/api/models")
      .then((res) => res.json() as Promise<ModelsResponse>)
      .then((json) => {
        if (!active) return;
        const list = Array.isArray(json.models) ? json.models : [];
        setModels(list);
        setFailed(list.length === 0);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const { models: cfgModels } = draft;

  const byId = React.useMemo(() => {
    const map = new Map<string, ModelRow>();
    for (const m of models) map.set(m.id, m);
    return map;
  }, [models]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? models.filter((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
      : models;
    return list.slice(0, 60);
  }, [models, query]);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">Models</h2>
        <p className="text-sm text-muted-foreground">
          Choose the default model your twin replies with, and set the cheap / balanced / best
          presets you can switch between later.
        </p>
      </header>

      {/* Presets */}
      <section className="space-y-3">
        <h3 className="text-sm font-medium">Presets</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          {PRESET_META.map(({ key, label, hint }) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`preset-${key}`}>
                {label}
                <span className="ml-1 font-normal text-muted-foreground">· {hint}</span>
              </Label>
              {failed ? (
                <Input
                  id={`preset-${key}`}
                  value={cfgModels.presets[key]}
                  onChange={(e) =>
                    update("models", {
                      presets: { ...cfgModels.presets, [key]: e.target.value },
                    })
                  }
                  placeholder="provider/model-id"
                  className="font-mono text-xs"
                />
              ) : (
                <select
                  id={`preset-${key}`}
                  value={cfgModels.presets[key]}
                  onChange={(e) =>
                    update("models", {
                      presets: { ...cfgModels.presets, [key]: e.target.value },
                    })
                  }
                  className="h-9 w-full rounded-3xl border border-transparent bg-input/50 px-3 font-mono text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
                >
                  {!byId.has(cfgModels.presets[key]) ? (
                    <option value={cfgModels.presets[key]}>{cfgModels.presets[key]}</option>
                  ) : null}
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Default model picker */}
      <section className="space-y-3 border-t border-border pt-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium">Default model</h3>
          <code className="font-mono text-xs text-muted-foreground">{cfgModels.default}</code>
        </div>

        {failed ? (
          <div className="space-y-1.5">
            <Input
              value={cfgModels.default}
              onChange={(e) => update("models", { default: e.target.value })}
              placeholder="provider/model-id"
              className="font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground">
              Couldn&rsquo;t load the live catalog — enter an OpenRouter model id directly.
            </p>
          </div>
        ) : (
          <>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search models…"
                className="pl-9"
                aria-label="Search models"
              />
            </div>

            {loading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Loading catalog…
              </div>
            ) : (
              <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-xl border border-border">
                {filtered.map((m) => {
                  const selected = m.id === cfgModels.default;
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => update("models", { default: m.id })}
                        aria-pressed={selected}
                        className={cn(
                          "flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
                          selected ? "bg-primary/10" : "hover:bg-muted/60",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded-full border",
                            selected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border",
                          )}
                        >
                          {selected ? <Check className="size-3" aria-hidden /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{m.name}</span>
                          <span className="block truncate font-mono text-[11px] text-muted-foreground">
                            {m.id}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {m.supportsTools ? (
                            <Wrench
                              className="size-3.5 text-muted-foreground"
                              aria-label="Supports tools"
                            />
                          ) : null}
                          <Badge variant="outline" className="font-mono">
                            {formatPrice(m.promptPerM)}
                          </Badge>
                        </span>
                      </button>
                    </li>
                  );
                })}
                {filtered.length === 0 ? (
                  <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                    No models match &ldquo;{query}&rdquo;.
                  </li>
                ) : null}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              Prices are USD per 1M prompt tokens.{" "}
              <Wrench className="inline size-3" aria-hidden /> indicates tool/function-calling
              support.
            </p>
          </>
        )}
      </section>
    </div>
  );
}

export default ModelsStep;
