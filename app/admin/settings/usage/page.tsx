"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, ShieldAlert, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useConfigEditor, SaveBar, EditorStatus } from "../../_lib";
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

export default function SettingsUsagePage() {
  const { config, setConfig, state, error, save, publishes } = useConfigEditor();
  const t = useTranslations("adminSettings");

  if (!config) {
    return <EditorStatus state={state} error={error} />;
  }

  const patchUsage = (u: Partial<TwinfolioConfig["usage"]>) =>
    setConfig({ ...config, usage: { ...config.usage, ...u } });
  const patchCaps = (c: Partial<TwinfolioConfig["usage"]["caps"]>) =>
    setConfig({ ...config, usage: { ...config.usage, caps: { ...config.usage.caps, ...c } } });

  return (
    <>
      <div className="space-y-6">
        <SpendSection />

        <CollapsibleSection
          title={t("usage.dailyCapsTitle")}
          description={t("usage.dailyCapsDescription")}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <NumberField
              label={t("usage.siteTokensPerDayLabel")}
              value={config.usage.caps.siteDailyTokens}
              onChange={(n) => patchCaps({ siteDailyTokens: n })}
              hint={t("usage.siteTokensPerDayHint")}
            />
            <NumberField
              label={t("usage.siteTurnsPerDayLabel")}
              value={config.usage.caps.siteDailyTurns}
              onChange={(n) => patchCaps({ siteDailyTurns: n })}
              hint={t("usage.siteTurnsPerDayHint")}
            />
            <NumberField
              label={t("usage.perVisitorTurnsPerDayLabel")}
              value={config.usage.caps.perVisitorDailyTurns}
              onChange={(n) => patchCaps({ perVisitorDailyTurns: n })}
              hint={t("usage.perVisitorTurnsPerDayHint")}
            />
          </div>
        </CollapsibleSection>

        <CollapsibleSection
          title={t("usage.perTurnEstimateTitle")}
          description={t("usage.perTurnEstimateDescription")}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              label={t("usage.simpleTurnLabel")}
              value={config.usage.estimate.simple}
              onChange={(n) =>
                setConfig({
                  ...config,
                  usage: { ...config.usage, estimate: { ...config.usage.estimate, simple: n } },
                })
              }
            />
            <NumberField
              label={t("usage.complexTurnLabel")}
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
          title={t("usage.limitMessageTitle")}
          description={t("usage.limitMessageDescription")}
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

      <SaveBar state={state} error={error} onSave={() => void save()} publishes={publishes} />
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
  const t = useTranslations("adminSettings");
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
      title={t("usage.spendTitle")}
      description={t("usage.spendDescription")}
      defaultOpen
    >
      <div className="space-y-5">
        {loading ? (
          <p className="text-sm text-muted-foreground">{t("usage.loadingSpend")}</p>
        ) : failed ? (
          <p className="text-sm text-destructive">{t("usage.spendLoadFailed")}</p>
        ) : or ? (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <SpendStat label={t("usage.spendToday")} value={usd(or.usageToday)} />
              <SpendStat label={t("usage.spendWeek")} value={usd(or.usageWeek)} />
              <SpendStat label={t("usage.spendMonth")} value={usd(or.usageMonth)} />
              <SpendStat label={t("usage.spendTotal")} value={usd(or.usageTotal)} />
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
                  {t.rich("usage.noSpendLimit", {
                    strong: (chunks) => <strong className="font-medium">{chunks}</strong>,
                  })}
                </span>
              </a>
            ) : (
              <div className="space-y-2 rounded-md border border-border bg-muted/30 px-4 py-3">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-foreground">
                    {t("usage.spendOfLimit", { used: usd(or.usageTotal), limit: usd(or.limit) })}
                  </span>
                  <span className="text-muted-foreground">
                    {t("usage.spendRemaining", {
                      remaining: usd(or.remaining ?? Math.max(0, or.limit - or.usageTotal)),
                    })}
                  </span>
                </div>
                <Progress value={or.limit > 0 ? (or.usageTotal / or.limit) * 100 : 0} />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <a href="https://openrouter.ai/activity" target="_blank" rel="noreferrer">
                  {t("usage.openRouterActivity")}
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
              <Button variant="link" size="sm" asChild>
                <a href="https://openrouter.ai/activity" target="_blank" rel="noreferrer">
                  {t("usage.requestLogs")}
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
              <span className="text-xs text-muted-foreground">
                {t("usage.perModelBreakdownNote")}
              </span>
            </div>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
            {t("usage.connectKeyForSpend")}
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
  const t = useTranslations("adminSettings");
  const { site, caps, perInstance } = data;
  return (
    <div className="space-y-1.5 border-t border-border pt-4">
      <div className="flex items-center gap-2">
        <Label className="text-xs">{t("usage.inAppCounters")}</Label>
        {!data.enabled ? (
          <Badge variant="outline" className="text-[10px]">
            {t("usage.limitsOff")}
          </Badge>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground tabular-nums">
        {t("usage.siteWideToday", {
          turns: site.turns,
          turnsCap: caps.siteDailyTurns,
          tokens: site.tokens,
          tokensCap: caps.siteDailyTokens,
        })}
      </p>
      {perInstance ? (
        <p className="text-xs text-muted-foreground">
          {t("usage.perInstanceNote")}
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
  const t = useTranslations("adminSettings");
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
      title={t("usage.protectionTitle")}
      description={t("usage.protectionDescription")}
      defaultOpen
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-md border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            {t("usage.capHitNote")}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="enabled">{t("usage.enforceUsageLimits")}</Label>
            <p className="text-xs text-muted-foreground">
              {enabled
                ? t("usage.protectionOnHint")
                : t("usage.protectionOffHint")}
            </p>
          </div>
          <Switch id="enabled" checked={enabled} onCheckedChange={handleToggle} />
        </div>

        {confirming && enabled ? (
          <div className="space-y-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <div className="space-y-1 text-sm">
                <p className="font-medium text-destructive">{t("usage.turnOffProtectionConfirm")}</p>
                <p className="text-muted-foreground">
                  {t.rich("usage.turnOffProtectionBody", {
                    strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
                  })}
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
                {t("usage.yesDisableProtection")}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
                {t("usage.cancel")}
              </Button>
              <a
                href="https://openrouter.ai/settings/credits"
                target="_blank"
                rel="noreferrer"
                className="ms-auto text-xs text-muted-foreground underline-offset-2 hover:underline"
              >
                {t("usage.setCreditLimit")}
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
