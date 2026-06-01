"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Wrench, Check, Sparkles } from "lucide-react";
import { useConfigEditor, SectionHeader, SaveBar, EditorStatus } from "../_lib";
import type { ModelRow, ModelPresets } from "@/app/api/models/route";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LanguageSelect } from "@/components/interview/language-select";
import { cn } from "@/lib/utils";

type PresetKey = "cheap" | "balanced" | "best";

export default function ModelsPage() {
  const { config, setConfig, state, error, save } = useConfigEditor();
  const [models, setModels] = useState<ModelRow[]>([]);
  const [suggested, setSuggested] = useState<ModelPresets | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [assignTarget, setAssignTarget] = useState<"default" | PresetKey>("default");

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
    return (
      <>
        <SectionHeader title="Models" />
        <EditorStatus state={state} error={error} />
      </>
    );
  }

  const assign = (id: string) => {
    if (assignTarget === "default") {
      setConfig({ ...config, models: { ...config.models, default: id } });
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
      <SectionHeader
        title="Models"
        description="Choose the chat brain. Prices are live from OpenRouter, shown per 1M tokens."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Current selection</CardTitle>
            <CardDescription>What your twin uses today.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <CurrentRow label="Default" value={config.models.default} active={assignTarget === "default"} onPick={() => setAssignTarget("default")} />
            <CurrentRow label="Cheap preset" value={config.models.presets.cheap} active={assignTarget === "cheap"} onPick={() => setAssignTarget("cheap")} />
            <CurrentRow label="Balanced preset" value={config.models.presets.balanced} active={assignTarget === "balanced"} onPick={() => setAssignTarget("balanced")} />
            <CurrentRow label="Best preset" value={config.models.presets.best} active={assignTarget === "best"} onPick={() => setAssignTarget("best")} />
            <p className="text-xs text-muted-foreground">
              Pick a slot above, then click a model below to assign it.
            </p>
            {suggested && (suggested.cheap || suggested.balanced || suggested.best) ? (
              <Button type="button" variant="outline" size="sm" onClick={applySuggested}>
                <Sparkles className="h-4 w-4" /> Use suggested presets
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Catalog</CardTitle>
            <CardDescription>
              {catalogError
                ? "OpenRouter catalog unavailable — your saved config still applies. You can type a model id directly in Identity/env."
                : `${models.length} models. Click one to assign it to the “${assignTarget}” slot.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Voice interview</CardTitle>
            <CardDescription>
              The default language your twin speaks when it interviews you by voice. You can still
              switch it per session on the start screen.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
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
          </CardContent>
        </Card>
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
