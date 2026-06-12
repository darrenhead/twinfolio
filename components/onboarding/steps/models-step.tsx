"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

import type { StepProps } from "@/components/onboarding/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModelPicker, type ModelOption } from "@/components/models/model-picker";
import { KeyField } from "@/components/onboarding/key-field";

type ModelsResponse = {
  models?: ModelOption[];
  error?: string;
};

/**
 * Models step — fetches the OpenRouter catalog and lets the owner pick the
 * default model via a branded {@link ModelPicker}. Degrades to a plain text
 * input if the fetch fails.
 */
export function ModelsStep({ draft, update, serverFlags }: StepProps) {
  const t = useTranslations("onboarding");
  const [models, setModels] = React.useState<ModelOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [failed, setFailed] = React.useState(false);
  // Optimistic key presence — Save/Disconnect in this mount overrides the
  // server-rendered flag (static for this mount) so the row tracks the action
  // both ways; a one-way "saved" latch left Disconnect showing Connected.
  const [keyOverride, setKeyOverride] = React.useState<boolean | null>(null);
  const keyPresent = keyOverride ?? serverFlags.hasOpenRouter;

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
            {t("models.defaultLabel")}
          </Label>
          {loading ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              {t("models.loadingCatalog")}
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
            <p className="text-xs text-muted-foreground">{t("models.catalogFailed")}</p>
          </div>
        ) : (
          <ModelPicker
            value={cfgModels.default}
            onChange={(id) => update("models", { default: id })}
            models={models}
            placeholder={t("models.pickerPlaceholder")}
            ariaLabelledby="model-default-label"
          />
        )}

        <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {t.rich("models.freeNote", {
            strong: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
          })}
        </p>
      </section>

      {/* OpenRouter key — the chat brain. Entering it here saves to .env.local
          (dev) just like the Knowledge step; pairing it with the model picker
          is the natural place to add it. The blurb above explains *why* the key
          matters before we ask for it. */}
      <section className="space-y-2.5 border-t border-border pt-6">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t.rich("models.whyKey", {
            strong: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
          })}
        </p>
        <KeyField
          provider="openrouter"
          label={t("corpus.keys.openrouterLabel")}
          present={keyPresent}
          onSaved={() => setKeyOverride(true)}
          onRemoved={() => setKeyOverride(false)}
        />
      </section>
    </div>
  );
}

export default ModelsStep;
