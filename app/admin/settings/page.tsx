"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Sparkles, Trash2, Wrench } from "lucide-react";
import { useConfigEditor, SaveBar, EditorStatus } from "../_lib";
import type { ModelRow, ModelPresets } from "@/app/api/models/route";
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

type PresetKey = "cheap" | "balanced" | "best";

const PRESET_META: { key: PresetKey; label: string; hint: string }[] = [
  { key: "cheap", label: "Cheap", hint: "Lowest cost, high volume" },
  { key: "balanced", label: "Balanced", hint: "Everyday default" },
  { key: "best", label: "Best", hint: "Flagship quality" },
];

/**
 * Settings → Models. Mirrors the onboarding model step: one branded
 * {@link ModelPicker} per slot (logos, provider grouping, search, tool + price)
 * — Default, the quick-switch presets, and the text-interview brain — plus
 * fallback routing and the voice-interview language. Degrades to plain id
 * inputs if the OpenRouter catalog can't load.
 */
export default function SettingsModelsPage() {
  const { config, setConfig, state, error, save } = useConfigEditor();
  const [models, setModels] = useState<ModelRow[]>([]);
  const [suggested, setSuggested] = useState<ModelPresets | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/models", { cache: "no-store" });
        const json = (await res.json()) as {
          models: ModelRow[];
          presets: ModelPresets;
          error?: string;
        };
        if (!alive) return;
        setModels(json.models ?? []);
        setSuggested(json.presets ?? null);
        if (json.error) setCatalogError(json.error);
      } catch (e) {
        if (alive) setCatalogError(e instanceof Error ? e.message : "Catalog unavailable");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!config) {
    return <EditorStatus state={state} error={error} />;
  }

  const m = config.models;
  const failed = Boolean(catalogError) || models.length === 0;
  const enabled = m.presetsEnabled;
  const anyPreset = enabled.cheap || enabled.balanced || enabled.best;
  // A free default never routes to paid fallbacks — the chain is restricted to
  // free models (incl. a built-in free chain), so fallbacks add resilience with
  // no billing risk regardless of the toggle below.
  const freeDefault = isFreeModel(m.default);

  const patchModels = (patch: Partial<typeof m>) =>
    setConfig({ ...config, models: { ...config.models, ...patch } });
  const setPreset = (key: PresetKey, id: string) =>
    patchModels({ presets: { ...m.presets, [key]: id } });
  const setPresetEnabled = (key: PresetKey, on: boolean) =>
    patchModels({ presetsEnabled: { ...m.presetsEnabled, [key]: on } });
  const setAllPresets = (on: boolean) =>
    patchModels({ presetsEnabled: { cheap: on, balanced: on, best: on } });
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

  const applySuggested = () => {
    if (!suggested) return;
    patchModels({
      default: suggested.cheap ?? m.default,
      presets: {
        cheap: suggested.cheap ?? m.presets.cheap,
        balanced: suggested.balanced ?? m.presets.balanced,
        best: suggested.best ?? m.presets.best,
      },
    });
  };

  return (
    <>
      <div className="space-y-6">
        <CollapsibleSection
          title="Models"
          description="The brain your twin runs on. Pick from the live OpenRouter catalog."
          defaultOpen
        >
          <div className="space-y-6">
            {loading ? (
              <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                Loading catalog…
              </span>
            ) : null}

            {/* Default ------------------------------------------------------ */}
            <section className="space-y-2.5">
              <Label id="model-default-label" className="text-sm font-medium">
                Default model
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
                  placeholder="Select the default model…"
                  ariaLabelledby="model-default-label"
                />
              )}
              <p className="text-muted-foreground bg-muted/40 rounded-lg px-3 py-2 text-xs leading-relaxed">
                <span className="text-foreground font-medium">Free models work great here.</span>{" "}
                OpenRouter&rsquo;s $0 models run over the same chat API (rate-limited). Retrieval runs
                on Gemini File Search either way, so a free model doesn&rsquo;t affect your twin&rsquo;s
                memory.
              </p>
            </section>

            {/* Interview ---------------------------------------------------- */}
            <section className="border-border space-y-2.5 border-t pt-6">
              <Label id="model-interview-label" className="text-sm font-medium">
                Interview model
              </Label>
              {failed ? (
                <Input
                  aria-labelledby="model-interview-label"
                  value={config.interview.textModel}
                  onChange={(e) => setInterviewModel(e.target.value)}
                  placeholder="provider/model-id (blank = inherit default)"
                  className="font-mono text-xs"
                />
              ) : (
                <ModelPicker
                  value={config.interview.textModel}
                  onChange={setInterviewModel}
                  models={models}
                  placeholder="Inherits the default model"
                  ariaLabelledby="model-interview-label"
                />
              )}
              <p className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 text-xs">
                <span>
                  The text-interview brain. Pick a model with the{" "}
                  <Badge variant="outline" className="mx-0.5 gap-1 align-middle text-[10px]">
                    <Wrench className="h-3 w-3" /> tools
                  </Badge>{" "}
                  badge so it can read links you share. Empty inherits Default.
                </span>
                {config.interview.textModel ? (
                  <button
                    type="button"
                    onClick={() => setInterviewModel("")}
                    className="text-foreground underline-offset-2 hover:underline"
                  >
                    Reset to Default
                  </button>
                ) : null}
              </p>
            </section>

            {/* Presets ------------------------------------------------------ */}
            <section className="border-border space-y-4 border-t pt-6">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-medium">Quick-switch presets</h3>
                  <p className="text-muted-foreground text-xs">
                    Tiers visitors can switch between in the chat.{" "}
                    <Wrench className="inline size-3" aria-hidden /> indicates tool support.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {suggested && (suggested.cheap || suggested.balanced || suggested.best) ? (
                    <Button type="button" variant="outline" size="sm" onClick={applySuggested}>
                      <Sparkles className="h-4 w-4" /> Suggested
                    </Button>
                  ) : null}
                  <Switch
                    checked={anyPreset}
                    onCheckedChange={setAllPresets}
                    aria-label="Offer quick-switch presets"
                  />
                </div>
              </div>

              {!anyPreset ? (
                <p className="text-muted-foreground text-xs">
                  Presets are off — your chat offers only the default model.
                </p>
              ) : null}

              <div className={cn("divide-border/50 flex flex-col divide-y", !anyPreset && "hidden")}>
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
                          <span className="text-muted-foreground block text-xs">{hint}</span>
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
                              value={m.presets[key]}
                              onChange={(e) => setPreset(key, e.target.value)}
                              placeholder="provider/model-id"
                              className="font-mono text-xs"
                            />
                          ) : (
                            <ModelPicker
                              value={m.presets[key]}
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
        </CollapsibleSection>

        <CollapsibleSection
          title="Fallbacks & routing"
          description="What happens when your default model is rate-limited or unavailable."
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <Label htmlFor="allow-fallbacks" className="cursor-pointer">
                  Allow fallbacks
                </Label>
                <p className="text-xs text-muted-foreground">
                  Let requests fall through to the chain below when the default model can&apos;t answer.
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
                Your default is a <span className="font-medium">free</span> model, so fallbacks are
                restricted to free models — they add resilience with{" "}
                <span className="font-medium">zero billing risk</span>, whether or not the toggle above
                is on. Any paid models below are skipped.
              </p>
            ) : config.models.routing.allow_fallbacks ? (
              <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                Fallbacks can cost money — if your default is rate-limited or down, requests fall
                through to the models below (paid, unless that provider is covered by your OpenRouter
                BYOK key).
              </p>
            ) : (
              <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                Off (recommended): only your default model is used; if it&apos;s unavailable the turn
                fails gracefully instead of billing a paid fallback.
              </p>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Fallback models — tried in order
                </p>
                <Button type="button" variant="outline" size="sm" onClick={applySuggestedFallbacks}>
                  <Sparkles className="h-4 w-4" /> Suggested
                </Button>
              </div>

              {m.fallbacks.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No fallbacks — your default is used on its own. Add one, or use{" "}
                  <span className="font-medium">Suggested</span>.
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
                        Fallback model {i + 1}
                      </span>
                      <span
                        aria-hidden
                        className="text-muted-foreground w-4 shrink-0 text-right text-xs tabular-nums"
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
                            placeholder="Pick a fallback model…"
                            ariaLabelledby={`fallback-${i}-label`}
                          />
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeFallback(i)}
                        aria-label={`Remove fallback ${i + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {m.fallbacks.length < MAX_FALLBACKS ? (
                <Button type="button" variant="outline" size="sm" onClick={addFallback}>
                  <Plus className="h-4 w-4" /> Add fallback
                </Button>
              ) : (
                <p className="text-muted-foreground text-[11px]">
                  OpenRouter routes through up to {MAX_MODELS_IN_CHAIN} models — your default plus{" "}
                  {MAX_FALLBACKS}.
                </p>
              )}
            </div>
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Voice interview"
          description="The default language your twin speaks when it interviews you by voice. You can still switch it per session on the start screen."
        >
          <div className="space-y-2">
            <Label htmlFor="interview-language">Default language</Label>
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
              Some languages (e.g. Japanese) are also written into the interviewer prompt — not just
              the speech engine — so the whole conversation stays in that language. Save below to apply.
            </p>
          </div>
        </CollapsibleSection>
      </div>

      <SaveBar state={state} error={error} onSave={() => void save()} />
    </>
  );
}
