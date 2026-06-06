"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModelPicker, type ModelOption } from "@/components/models/model-picker";

type ModelsResponse = {
  models?: ModelOption[];
  error?: string;
};

/**
 * Models step — fetches the OpenRouter catalog and lets the owner pick the
 * default model via a branded {@link ModelPicker}. Degrades to a plain text
 * input if the fetch fails.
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
    </div>
  );
}

export default ModelsStep;
