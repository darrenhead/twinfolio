"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, ShieldAlert, ShieldCheck } from "lucide-react";
import { useConfigEditor, SectionHeader, SaveBar, EditorStatus } from "../_lib";
import type { TwinfolioConfig } from "@/lib/config/schema";
import type { UsageResponse } from "@/app/api/usage/route";
import { CollapsibleSection } from "@/components/admin/collapsible-section";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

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
        <SpendSection />

        <CollapsibleSection
          title="Daily caps"
          description="Reset every day. Set generously, then tighten if needed."
        >
          <div className="grid gap-4 sm:grid-cols-3">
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
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Per-turn estimate"
          description="Used to pre-charge the token budget before a model replies."
        >
          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title="Limit message"
          description="Shown to visitors once a cap is reached."
        >
          <Textarea
            value={config.usage.limitMessage}
            onChange={(e) => patchUsage({ limitMessage: e.target.value })}
            rows={3}
          />
        </CollapsibleSection>

        <ProtectionSection
          enabled={config.usage.enabled}
          onChange={(v) => patchUsage({ enabled: v })}
        />
      </div>

      <SaveBar state={state} error={error} onSave={() => void save()} />
    </>
  );
}

/** Format a USD amount, keeping precision on tiny spends ($0.0013) but tidy on big ones. */
function usd(n: number): string {
  return `$${n.toFixed(n < 1 ? 4 : 2)}`;
}

/**
 * Owner-only live spend, read from /api/usage on mount. The `openrouter` field is
 * the REAL $ truth (admin-gated, null in demo / on the public page). The in-app
 * site counters below are approximate across serverless instances — we say so.
 */
function SpendSection() {
  const [data, setData] = useState<UsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/usage", { cache: "no-store" });
        if (!res.ok) throw new Error(`Load failed (${res.status})`);
        const json = (await res.json()) as UsageResponse;
        if (!alive) return;
        setData(json);
      } catch {
        if (alive) setFailed(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const or = data?.openrouter ?? null;

  return (
    <CollapsibleSection
      title="Spend (live from OpenRouter)"
      description="Your real AI bill, straight from OpenRouter — the source of truth for money."
      defaultOpen
    >
      <div className="space-y-5">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading spend…</p>
        ) : failed ? (
          <p className="text-sm text-destructive">Couldn’t load spend right now.</p>
        ) : or ? (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <SpendStat label="Today" value={usd(or.usageToday)} />
              <SpendStat label="This week" value={usd(or.usageWeek)} />
              <SpendStat label="This month" value={usd(or.usageMonth)} />
              <SpendStat label="Total" value={usd(or.usageTotal)} />
            </div>

            {or.limit == null ? (
              <a
                href="https://openrouter.ai/settings/credits"
                target="_blank"
                rel="noreferrer"
                className="flex items-start gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm transition-colors hover:bg-amber-500/15"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-500" />
                <span className="text-amber-700 dark:text-amber-400">
                  <strong className="font-medium">No spend limit set — your bill is uncapped.</strong>{" "}
                  Set one to hard-cap it →
                </span>
              </a>
            ) : (
              <div className="space-y-2 rounded-md border border-border bg-muted/30 px-4 py-3">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-foreground">
                    {usd(or.usageTotal)} of {usd(or.limit)} limit
                  </span>
                  <span className="text-muted-foreground">
                    {usd(or.remaining ?? Math.max(0, or.limit - or.usageTotal))} remaining
                  </span>
                </div>
                <Progress value={or.limit > 0 ? (or.usageTotal / or.limit) * 100 : 0} />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <a href="https://openrouter.ai/activity" target="_blank" rel="noreferrer">
                  OpenRouter Activity
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
              <Button variant="link" size="sm" asChild>
                <a href="https://openrouter.ai/activity" target="_blank" rel="noreferrer">
                  Request logs
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
              <span className="text-xs text-muted-foreground">
                per-model breakdown &amp; logs live on OpenRouter.
              </span>
            </div>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
            Connect an OpenRouter key to see real spend.
          </p>
        )}

        {data ? <InAppCounters data={data} /> : null}
      </div>
    </CollapsibleSection>
  );
}

function SpendStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/30 px-3 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums tracking-tight">{value}</p>
    </div>
  );
}

/** Read-only mirror of the in-app meter counts (approximate across instances in prod). */
function InAppCounters({ data }: { data: UsageResponse }) {
  const { site, caps, perInstance } = data;
  return (
    <div className="space-y-1.5 border-t border-border pt-4">
      <div className="flex items-center gap-2">
        <Label className="text-xs">In-app counters</Label>
        {!data.enabled ? (
          <Badge variant="outline" className="text-[10px]">
            limits off
          </Badge>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground tabular-nums">
        Site-wide today: {site.turns} of {caps.siteDailyTurns} turns · {site.tokens} of{" "}
        {caps.siteDailyTokens} tokens
      </p>
      {perInstance ? (
        <p className="text-xs text-muted-foreground">
          Approximate across instances in production — counted per serverless instance, so the
          real-money truth above is OpenRouter.
        </p>
      ) : null}
    </div>
  );
}

/**
 * The master on/off for every cap. Turning protection ON is safe (it restores
 * the brakes) so it applies immediately. Turning it OFF removes the only in-app
 * cost ceiling — a viral moment or abuse could then run up the OpenRouter bill
 * unchecked — so we treat disabling as a deliberate destructive action and gate
 * it behind an explicit confirm. (No AlertDialog primitive in the kit, so this
 * is an inline two-step confirm — zero new deps.)
 */
function ProtectionSection({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (v: boolean) => void;
}) {
  const [confirming, setConfirming] = useState(false);

  const handleToggle = (next: boolean) => {
    if (next) {
      onChange(true); // re-enabling is safe → apply now
      setConfirming(false);
    } else {
      setConfirming(true); // don't disable yet — wait for explicit confirm
    }
  };

  return (
    <CollapsibleSection
      title="Protection"
      description="The master switch for every cap above. Disabling it removes your cost brakes."
      defaultOpen
    >
      <div className="space-y-4">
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
            <p className="text-xs text-muted-foreground">
              {enabled
                ? "On — caps protect your AI budget."
                : "Off — no in-app cap. Only your OpenRouter credit limit can stop a runaway bill."}
            </p>
          </div>
          <Switch id="enabled" checked={enabled} onCheckedChange={handleToggle} />
        </div>

        {confirming && enabled ? (
          <div className="space-y-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <div className="space-y-1 text-sm">
                <p className="font-medium text-destructive">Turn off usage protection?</p>
                <p className="text-muted-foreground">
                  Every visitor will be able to chat with{" "}
                  <strong className="text-foreground">no per-visitor or site-wide cap</strong>. A
                  traffic spike or abuse could run up your OpenRouter bill — the only thing left to
                  stop it is your OpenRouter credit limit. Make sure you&apos;ve set one.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  onChange(false);
                  setConfirming(false);
                }}
              >
                Yes, disable protection
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <a
                href="https://openrouter.ai/settings/credits"
                target="_blank"
                rel="noreferrer"
                className="ml-auto text-xs text-muted-foreground underline-offset-2 hover:underline"
              >
                Set a credit limit →
              </a>
            </div>
          </div>
        ) : null}
      </div>
    </CollapsibleSection>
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
