"use client";

import { ShieldCheck } from "lucide-react";
import { useConfigEditor, SectionHeader, SaveBar, EditorStatus } from "../_lib";
import type { TwinfolioConfig } from "@/lib/config/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export default function UsagePage() {
  const { config, setConfig, state, error, save } = useConfigEditor();

  if (!config) {
    return (
      <>
        <SectionHeader title="Usage limits" />
        <EditorStatus state={state} error={error} />
      </>
    );
  }

  const patchUsage = (u: Partial<TwinfolioConfig["usage"]>) =>
    setConfig({ ...config, usage: { ...config.usage, ...u } });
  const patchCaps = (c: Partial<TwinfolioConfig["usage"]["caps"]>) =>
    setConfig({ ...config, usage: { ...config.usage, caps: { ...config.usage.caps, ...c } } });

  return (
    <>
      <SectionHeader
        title="Usage limits"
        description="Guardrails on your own AI spend. The chat runs on YOUR OpenRouter key — these caps keep a viral moment from draining your budget."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Protection</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3 rounded-md border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                When a cap is hit, visitors see your friendly limit message instead of a real model
                call. Nothing is billed past the cap.
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="enabled">Enforce usage limits</Label>
                <p className="text-xs text-muted-foreground">Turn off only if you trust your traffic.</p>
              </div>
              <Switch
                id="enabled"
                checked={config.usage.enabled}
                onCheckedChange={(v) => patchUsage({ enabled: v })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily caps</CardTitle>
            <CardDescription>Reset every day. Set generously, then tighten if needed.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <NumberField
              label="Site tokens / day"
              value={config.usage.caps.siteDailyTokens}
              onChange={(n) => patchCaps({ siteDailyTokens: n })}
              hint="Total tokens across all visitors."
            />
            <NumberField
              label="Site turns / day"
              value={config.usage.caps.siteDailyTurns}
              onChange={(n) => patchCaps({ siteDailyTurns: n })}
              hint="Total chat messages site-wide."
            />
            <NumberField
              label="Per-visitor turns / day"
              value={config.usage.caps.perVisitorDailyTurns}
              onChange={(n) => patchCaps({ perVisitorDailyTurns: n })}
              hint="Per-IP message budget."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Per-turn estimate</CardTitle>
            <CardDescription>Used to pre-charge the token budget before a model replies.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <NumberField
              label="Simple turn (tokens)"
              value={config.usage.estimate.simple}
              onChange={(n) =>
                setConfig({
                  ...config,
                  usage: { ...config.usage, estimate: { ...config.usage.estimate, simple: n } },
                })
              }
            />
            <NumberField
              label="Complex turn (tokens)"
              value={config.usage.estimate.complex}
              onChange={(n) =>
                setConfig({
                  ...config,
                  usage: { ...config.usage, estimate: { ...config.usage.estimate, complex: n } },
                })
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Limit message</CardTitle>
            <CardDescription>Shown to visitors once a cap is reached.</CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              value={config.usage.limitMessage}
              onChange={(e) => patchUsage({ limitMessage: e.target.value })}
              rows={3}
            />
          </CardContent>
        </Card>
      </div>

      <SaveBar state={state} error={error} onSave={() => void save()} />
    </>
  );
}

function NumberField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type="number"
        min={0}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
      />
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
