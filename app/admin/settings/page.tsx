"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Plus, Sparkles, Trash2, Wrench } from "lucide-react";
import { useConfigEditor, SaveBar, EditorStatus } from "../_lib";
import type { ModelRow } from "@/app/api/models/route";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ModelPicker } from "@/components/models/model-picker";
import { LanguageSelect } from "@/components/interview/language-select";
import { MAX_MODELS_IN_CHAIN, SUGGESTED_FALLBACKS, isFreeModel } from "@/lib/ai/model-chain";
import { cn } from "@/lib/utils";

/**
 * Settings → Models. Mirrors the onboarding model step: one branded
 * {@link ModelPicker} per slot (logos, provider grouping, search, tool + price)
 * — Default and the text-interview brain — plus fallback routing and the
 * voice-interview language. Degrades to plain id inputs if the OpenRouter
 * catalog can't load.
 */
export default function SettingsModelsPage() {
  const t = useTranslations("adminSettings");
  const { config, setConfig, state, error, save, publishes } = useConfigEditor();
  const [models, setModels] = useState<ModelRow[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/models", { cache: "no-store" });
        const json = (await res.json()) as {
          models: ModelRow[];
          error?: string;
        };
        if (!alive) return;
        setModels(json.models ?? []);
        if (json.error) setCatalogError(json.error);
      } catch (e) {
        if (alive) setCatalogError(e instanceof Error ? e.message : t("catalogUnavailable"));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // Mount-only catalog fetch; `t` is used only for an error message and is
    // stable, so we don't re-fetch the model list on a locale change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!config) {
    return <EditorStatus state={state} error={error} />;
  }

  const m = config.models;
  const failed = Boolean(catalogError) || models.length === 0;
  // A free default never routes to paid fallbacks — the chain is restricted to
  // free models (incl. a built-in free chain), so fallbacks add resilience with
  // no billing risk regardless of the toggle below.
  const freeDefault = isFreeModel(m.default);

  const patchModels = (patch: Partial<typeof m>) =>
    setConfig({ ...config, models: { ...config.models, ...patch } });
  const setInterviewModel = (id: string) =>
    setConfig({ ...config, interview: { ...config.interview, textModel: id } });

  // Owner-editable fallback chain. OpenRouter routes through up to
  // MAX_MODELS_IN_CHAIN models total (your default + the rest), so cap the
  // editable fallbacks at MAX_MODELS_IN_CHAIN - 1.
  const MAX_FALLBACKS = MAX_MODELS_IN_CHAIN - 1;
  const setFallback = (i: number, id: string) =>
    patchModels({ fallbacks: m.fallbacks.map((f, j) => (j === i ? id : f)) });
  const addFallback = () => patchModels({ fallbacks: [...m.fallbacks, ""] });
  const removeFallback = (i: number) =>
    patchModels({ fallbacks: m.fallbacks.filter((_, j) => j !== i) });
  const applySuggestedFallbacks = () => patchModels({ fallbacks: [...SUGGESTED_FALLBACKS] });

  return (
    <>
      <div className="space-y-6">
        <CollapsibleSection
          title={t("models.title")}
          description={t("models.description")}
          defaultOpen
        >
          <div className="space-y-6">
            {loading ? (
              <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                {t("loadingCatalog")}
              </span>
            ) : null}

            {/* Default ------------------------------------------------------ */}
            <section className="space-y-2.5">
              <Label id="model-default-label" className="text-sm font-medium">
                {t("defaultModel.label")}
              </Label>
              {failed ? (
                <Input
                  aria-labelledby="model-default-label"
                  value={m.default}
                  onChange={(e) => patchModels({ default: e.target.value })}
                  placeholder="provider/model-id"
                  className="font-mono text-xs"
                />
              ) : (
                <ModelPicker
                  value={m.default}
                  onChange={(id) => patchModels({ default: id })}
                  models={models}
                  placeholder={t("defaultModel.placeholder")}
                  ariaLabelledby="model-default-label"
                />
              )}
              <p className="text-muted-foreground bg-muted/40 rounded-lg px-3 py-2 text-xs leading-relaxed">
                <span className="text-foreground font-medium">{t("defaultModel.freeHeadline")}</span>{" "}
                {t("defaultModel.freeBody")}
              </p>
            </section>

            {/* Interview ---------------------------------------------------- */}
            <section className="border-border space-y-2.5 border-t pt-6">
              <Label id="model-interview-label" className="text-sm font-medium">
                {t("interviewModel.label")}
              </Label>
              {failed ? (
                <Input
                  aria-labelledby="model-interview-label"
                  value={config.interview.textModel}
                  onChange={(e) => setInterviewModel(e.target.value)}
                  placeholder={t("interviewModel.placeholderRaw")}
                  className="font-mono text-xs"
                />
              ) : (
                <ModelPicker
                  value={config.interview.textModel}
                  onChange={setInterviewModel}
                  models={models}
                  placeholder={t("interviewModel.placeholder")}
                  ariaLabelledby="model-interview-label"
                />
              )}
              <p className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 text-xs">
                <span>
                  {t("interviewModel.helpBefore")}{" "}
                  <Badge variant="outline" className="mx-0.5 gap-1 align-middle text-[10px]">
                    <Wrench className="h-3 w-3" /> {t("interviewModel.toolsBadge")}
                  </Badge>{" "}
                  {t("interviewModel.helpAfter")}
                </span>
                {config.interview.textModel ? (
                  <button
                    type="button"
                    onClick={() => setInterviewModel("")}
                    className="text-foreground underline-offset-2 hover:underline"
                  >
                    {t("interviewModel.reset")}
                  </button>
                ) : null}
              </p>
            </section>
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title={t("fallbacks.title")}
          description={t("fallbacks.description")}
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <Label htmlFor="allow-fallbacks" className="cursor-pointer">
                  {t("fallbacks.allowLabel")}
                </Label>
                <p className="text-xs text-muted-foreground">
                  {t("fallbacks.allowDescription")}
                </p>
              </div>
              <Switch
                id="allow-fallbacks"
                checked={config.models.routing.allow_fallbacks}
                onCheckedChange={(v) =>
                  setConfig({
                    ...config,
                    models: {
                      ...config.models,
                      routing: { ...config.models.routing, allow_fallbacks: v },
                    },
                  })
                }
              />
            </div>

            {freeDefault ? (
              <p className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                {t("fallbacks.freeBannerBefore")} <span className="font-medium">{t("fallbacks.freeBannerFreeWord")}</span> {t("fallbacks.freeBannerMid")}{" "}
                <span className="font-medium">{t("fallbacks.freeBannerNoRisk")}</span>
                {t("fallbacks.freeBannerAfter")}
              </p>
            ) : config.models.routing.allow_fallbacks ? (
              <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                {t("fallbacks.paidBanner")}
              </p>
            ) : (
              <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                {t("fallbacks.offBanner")}
              </p>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("fallbacks.listLabel")}
                </p>
                <Button type="button" variant="outline" size="sm" onClick={applySuggestedFallbacks}>
                  <Sparkles className="h-4 w-4" /> {t("fallbacks.suggested")}
                </Button>
              </div>

              {m.fallbacks.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {t("fallbacks.emptyBefore")}{" "}
                  <span className="font-medium">{t("fallbacks.suggested")}</span>{t("fallbacks.emptyAfter")}
                </p>
              ) : (
                <div
                  className={cn(
                    "space-y-2 transition-opacity",
                    !config.models.routing.allow_fallbacks && !freeDefault && "opacity-50",
                  )}
                >
                  {m.fallbacks.map((id, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span id={`fallback-${i}-label`} className="sr-only">
                        {t("fallbacks.fallbackModelN", { n: i + 1 })}
                      </span>
                      <span
                        aria-hidden
                        className="text-muted-foreground w-4 shrink-0 text-end text-xs tabular-nums"
                      >
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        {failed ? (
                          <Input
                            aria-labelledby={`fallback-${i}-label`}
                            value={id}
                            onChange={(e) => setFallback(i, e.target.value)}
                            placeholder="provider/model-id"
                            className="font-mono text-xs"
                          />
                        ) : (
                          <ModelPicker
                            value={id}
                            onChange={(v) => setFallback(i, v)}
                            models={models}
                            placeholder={t("fallbacks.pickPlaceholder")}
                            ariaLabelledby={`fallback-${i}-label`}
                          />
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeFallback(i)}
                        aria-label={t("fallbacks.removeFallbackN", { n: i + 1 })}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {m.fallbacks.length < MAX_FALLBACKS ? (
                <Button type="button" variant="outline" size="sm" onClick={addFallback}>
                  <Plus className="h-4 w-4" /> {t("fallbacks.addFallback")}
                </Button>
              ) : (
                <p className="text-muted-foreground text-[11px]">
                  {t("fallbacks.maxNote", { max: MAX_MODELS_IN_CHAIN, fallbacks: MAX_FALLBACKS })}
                </p>
              )}
            </div>
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title={t("voice.title")}
          description={t("voice.description")}
        >
          <div className="space-y-2">
            <Label htmlFor="interview-language">{t("voice.languageLabel")}</Label>
            <LanguageSelect
              id="interview-language"
              value={config.interview.voiceLanguage ?? ""}
              onValueChange={(code) =>
                setConfig({
                  ...config,
                  interview: { ...config.interview, voiceLanguage: code },
                })
              }
              triggerClassName="w-full sm:max-w-xs"
            />
            <p className="text-muted-foreground text-xs">
              {t("voice.languageHelp")}
            </p>
          </div>
        </CollapsibleSection>
      </div>

      <SaveBar state={state} error={error} onSave={() => void save()} publishes={publishes} />
    </>
  );
}
