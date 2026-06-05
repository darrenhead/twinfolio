"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Wrench, Check, Sparkles } from "lucide-react";
import { useConfigEditor, SaveBar, EditorStatus } from "../_lib";
import type { ModelRow, ModelPresets } from "@/app/api/models/route";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { LanguageSelect } from "@/components/interview/language-select";
import { cn } from "@/lib/utils";

type PresetKey = "cheap" | "balanced" | "best";

export default function SettingsModelsPage() {
  const { config, setConfig, state, error, save } = useConfigEditor();
  const [models, setModels] = useState<ModelRow[]>([]);
  const [suggested, setSuggested] = useState<ModelPresets | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [assignTarget, setAssignTarget] = useState<"default" | PresetKey | "interview">("default");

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
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = needle
      ? models.filter((m) => m.id.toLowerCase().includes(needle) || m.name.toLowerCase().includes(needle))
      : models;
    return list.slice(0, 200);
  }, [models, q]);

  if (!config) {
    return <EditorStatus state={state} error={error} />;
  }

  const assign = (id: string) => {
    if (assignTarget === "default") {
      setConfig({ ...config, models: { ...config.models, default: id } });
    } else if (assignTarget === "interview") {
      // The text-interview brain. Empty = inherit Default; a tool-capable model
      // is needed for the interviewer to read links you share (read_url).
      setConfig({ ...config, interview: { ...config.interview, textModel: id } });
    } else {
      setConfig({
        ...config,
        models: { ...config.models, presets: { ...config.models.presets, [assignTarget]: id } },
      });
    }
  };

  const applySuggested = () => {
    if (!suggested) return;
    setConfig({
      ...config,
      models: {
        ...config.models,
        default: suggested.cheap ?? config.models.default,
        presets: {
          cheap: suggested.cheap ?? config.models.presets.cheap,
          balanced: suggested.balanced ?? config.models.presets.balanced,
          best: suggested.best ?? config.models.presets.best,
        },
      },
    });
  };

  return (
    <>

      <div className="space-y-6">
        <CollapsibleSection
          title="Current selection"
          description="What your twin uses today."
          defaultOpen
        >
          <div className="space-y-3">
            <CurrentRow label="Default" value={config.models.default} active={assignTarget === "default"} onPick={() => setAssignTarget("default")} />
            <CurrentRow label="Cheap preset" value={config.models.presets.cheap} active={assignTarget === "cheap"} onPick={() => setAssignTarget("cheap")} />
            <CurrentRow label="Balanced preset" value={config.models.presets.balanced} active={assignTarget === "balanced"} onPick={() => setAssignTarget("balanced")} />
            <CurrentRow label="Best preset" value={config.models.presets.best} active={assignTarget === "best"} onPick={() => setAssignTarget("best")} />
            <CurrentRow label="Interview" value={config.interview.textModel || "— inherits Default"} active={assignTarget === "interview"} onPick={() => setAssignTarget("interview")} />
            {assignTarget === "interview" ? (
              <p className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 text-xs">
                <span>
                  The text-interview brain. Pick a model with the{" "}
                  <Badge variant="outline" className="mx-0.5 gap-1 align-middle text-[10px]">
                    <Wrench className="h-3 w-3" /> tools
                  </Badge>{" "}
                  badge so the interview can read links you share.
                </span>
                {config.interview.textModel ? (
                  <button
                    type="button"
                    onClick={() =>
                      setConfig({ ...config, interview: { ...config.interview, textModel: "" } })
                    }
                    className="text-foreground underline-offset-2 hover:underline"
                  >
                    Reset to Default
                  </button>
                ) : null}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Pick a slot above, then click a model below to assign it.
              </p>
            )}
            {suggested && (suggested.cheap || suggested.balanced || suggested.best) ? (
              <Button type="button" variant="outline" size="sm" onClick={applySuggested}>
                <Sparkles className="h-4 w-4" /> Use suggested presets
              </Button>
            ) : null}
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Catalog"
          description={
            catalogError
              ? "OpenRouter catalog unavailable — your saved config still applies. You can type a model id directly in Identity/env."
              : `${models.length} models. Click one to assign it to the “${assignTarget}” slot.`
          }
          defaultOpen
        >
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search models (e.g. claude, gpt, gemini)…"
                className="pl-9"
              />
            </div>

            {models.length === 0 && !catalogError ? (
              <p className="text-sm text-muted-foreground">Loading catalog…</p>
            ) : (
              <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto rounded-lg border border-border">
                {filtered.map((m) => {
                  const isAssigned =
                    config.models.default === m.id ||
                    config.interview.textModel === m.id ||
                    Object.values(config.models.presets).includes(m.id);
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => assign(m.id)}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent/50"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium">{m.name}</span>
                            {m.supportsTools ? (
                              <Badge variant="outline" className="gap-1 text-[10px]">
                                <Wrench className="h-3 w-3" /> tools
                              </Badge>
                            ) : null}
                            {isAssigned ? (
                              <Badge variant="secondary" className="gap-1 text-[10px]">
                                <Check className="h-3 w-3" /> in use
                              </Badge>
                            ) : null}
                          </span>
                          <span className="block truncate font-mono text-xs text-muted-foreground">
                            {m.id}
                          </span>
                        </span>
                        <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                          <span className="block">{fmtPrice(m.promptPerM)} in</span>
                          <span className="block">{fmtPrice(m.completionPerM)} out</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
                {filtered.length === 0 ? (
                  <li className="px-4 py-3 text-sm text-muted-foreground">No matches.</li>
                ) : null}
              </ul>
            )}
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

            {config.models.routing.allow_fallbacks ? (
              <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                Fallbacks can cost money — if your default model is rate-limited or down, requests fall
                through to the models below (which may be paid). With a free default this can silently
                bill you.
              </p>
            ) : (
              <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                Off (recommended): only your default model is used; if it&apos;s unavailable the turn
                fails gracefully instead of billing a paid fallback.
              </p>
            )}

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Fallback chain — tried in order, only when fallbacks are on.
              </p>
              {config.models.fallbacks.length === 0 ? (
                <p className="text-xs text-muted-foreground">No fallback models configured.</p>
              ) : (
                <ol
                  className={cn(
                    "space-y-1.5 transition-opacity",
                    config.models.routing.allow_fallbacks ? "opacity-100" : "opacity-40",
                  )}
                >
                  {config.models.fallbacks.map((id, i) => (
                    <li key={id} className="flex items-center gap-2.5">
                      <span className="w-4 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                        {i + 1}
                      </span>
                      <Badge variant="outline" className="truncate font-mono text-[11px] font-normal">
                        {id}
                      </Badge>
                    </li>
                  ))}
                </ol>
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

function CurrentRow({
  label,
  value,
  active,
  onPick,
}: {
  label: string;
  value: string;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-left transition-colors",
        active ? "border-primary bg-primary/5" : "border-border hover:bg-accent/50",
      )}
    >
      <span className="text-sm font-medium">{label}</span>
      <span className="truncate font-mono text-xs text-muted-foreground">{value || "—"}</span>
    </button>
  );
}

function fmtPrice(perM: number | null): string {
  if (perM == null) return "n/a";
  if (perM === 0) return "$0";
  if (perM < 1) return `$${perM.toFixed(2)}`;
  return `$${perM.toFixed(2)}`;
}
