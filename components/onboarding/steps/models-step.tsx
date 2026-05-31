"use client";

import * as React from "react";
import { Loader2, Wrench } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ModelPicker, type ModelOption } from "@/components/models/model-picker";
import { cn } from "@/lib/utils";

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

  const setPresetEnabled = React.useCallback(
    (key: PresetKey, on: boolean) => {
      update("models", { presetsEnabled: { ...cfgModels.presetsEnabled, [key]: on } });
    },
    [cfgModels.presetsEnabled, update],
  );

  const setAllPresets = React.useCallback(
    (on: boolean) => {
      update("models", { presetsEnabled: { cheap: on, balanced: on, best: on } });
    },
    [update],
  );

  const enabled = cfgModels.presetsEnabled;
  const anyOn = enabled.cheap || enabled.balanced || enabled.best;

  return (
    <div className="space-y-8">
      {/* Default model */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <Label id="model-default-label" className="text-sm font-medium">
            Default model
          </Label>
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
              aria-labelledby="model-default-label"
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
            ariaLabelledby="model-default-label"
          />
        )}

        <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">Free models work great here.</span>{" "}
          OpenRouter&rsquo;s $0 models run over the same chat API (rate-limited — roughly 20/min and
          50/day, ~1,000/day once you&rsquo;ve added $10 in credits). Your twin&rsquo;s memory runs
          on Gemini File Search either way, so a free model has no effect on retrieval.
        </p>
      </section>

      {/* Presets — stacked, each toggleable, with a master switch to disable all. */}
      <section className="space-y-4 border-t border-border pt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-medium">Quick-switch presets</h3>
            <p className="text-xs text-muted-foreground">
              Tiers your visitors can switch between in the chat. Prices are USD per 1M prompt
              tokens. <Wrench className="inline size-3" aria-hidden /> indicates tool support.
            </p>
          </div>
          <Switch
            checked={anyOn}
            onCheckedChange={setAllPresets}
            aria-label="Offer quick-switch presets"
            className="mt-0.5 shrink-0"
          />
        </div>

        {!anyOn ? (
          <p className="text-xs text-muted-foreground">
            Presets are off — your chat offers only the default model.
          </p>
        ) : null}

        <div className={cn("flex flex-col divide-y divide-border/50", !anyOn && "hidden")}>
          {PRESET_META.map(({ key, label, hint }) => {
            const on = enabled[key];
            return (
              <div key={key} className="py-4 first:pt-0 last:pb-0">
                <label
                  htmlFor={`preset-${key}-toggle`}
                  className="flex cursor-pointer items-center justify-between gap-3"
                >
                  <span className="space-y-0.5">
                    <span id={`preset-${key}-label`} className="block text-sm font-medium">
                      {label}
                    </span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                  <Switch
                    id={`preset-${key}-toggle`}
                    checked={on}
                    onCheckedChange={(checked) => setPresetEnabled(key, checked)}
                  />
                </label>
                {on ? (
                  <div className="mt-3">
                    {failed ? (
                      <Input
                        aria-labelledby={`preset-${key}-label`}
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
                        ariaLabelledby={`preset-${key}-label`}
                      />
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default ModelsStep;
