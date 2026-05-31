"use client";

import * as React from "react";
import { Loader2, Wrench } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModelPicker, type ModelOption } from "@/components/models/model-picker";

type ModelPresets = {
  cheap: string | null;
  balanced: string | null;
  best: string | null;
};

type ModelsResponse = {
  models?: ModelOption[];
  presets?: ModelPresets;
  error?: string;
};

type PresetKey = "cheap" | "balanced" | "best";

const PRESET_META: { key: PresetKey; label: string; hint: string }[] = [
  { key: "cheap", label: "Cheap", hint: "Lowest cost, high volume" },
  { key: "balanced", label: "Balanced", hint: "Everyday default" },
  { key: "best", label: "Best", hint: "Flagship quality" },
];

/**
 * Models step — fetches the OpenRouter catalog and lets the owner pick the
 * default model plus the cheap / balanced / best presets via a branded
 * {@link ModelPicker}. Degrades to plain text inputs if the fetch fails.
 */
export function ModelsStep({ draft, update }: StepProps) {
  const [models, setModels] = React.useState<ModelOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [failed, setFailed] = React.useState(false);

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

  const setPreset = React.useCallback(
    (key: PresetKey, id: string) => {
      update("models", { presets: { ...cfgModels.presets, [key]: id } });
    },
    [cfgModels.presets, update],
  );

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">Models</h2>
        <p className="text-sm text-muted-foreground">
          Choose the default model your twin replies with, and set the cheap / balanced / best
          presets you can switch between later.
        </p>
      </header>

      {/* Default model */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <Label className="text-sm font-medium">Default model</Label>
          {loading ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              Loading catalog…
            </span>
          ) : null}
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
          <ModelPicker
            value={cfgModels.default}
            onChange={(id) => update("models", { default: id })}
            models={models}
            placeholder="Select the default model…"
          />
        )}
      </section>

      {/* Presets */}
      <section className="space-y-4 border-t border-border pt-6">
        <div className="space-y-1">
          <h3 className="text-sm font-medium">Presets</h3>
          <p className="text-xs text-muted-foreground">
            Quick-switch tiers exposed in the composer. Prices are USD per 1M prompt tokens.{" "}
            <Wrench className="inline size-3" aria-hidden /> indicates tool/function-calling
            support.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          {PRESET_META.map(({ key, label, hint }) => (
            <div key={key} className="space-y-1.5">
              <Label className="block">
                {label}
                <span className="ml-1 font-normal text-muted-foreground">· {hint}</span>
              </Label>
              {failed ? (
                <Input
                  value={cfgModels.presets[key]}
                  onChange={(e) => setPreset(key, e.target.value)}
                  placeholder="provider/model-id"
                  className="font-mono text-xs"
                />
              ) : (
                <ModelPicker
                  value={cfgModels.presets[key]}
                  onChange={(id) => setPreset(key, id)}
                  models={models}
                  placeholder={`Pick ${label.toLowerCase()}…`}
                />
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default ModelsStep;
