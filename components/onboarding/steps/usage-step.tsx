"use client";

import * as React from "react";
import { Coins, ShieldCheck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import type { StepProps } from "@/components/onboarding/types";
import { TextAreaField, TextField } from "@/components/onboarding/fields";
import { Switch } from "@/components/ui/switch";
import type { ModelOption } from "@/components/models/model-picker";
import { estimateUsageCost, formatUsd } from "@/lib/usage/cost";

/**
 * Usage step — daily caps that protect the owner's AI budget, plus a rough
 * cost projection at those caps based on the default model's price.
 */
export function UsageStep({ draft, update }: StepProps) {
  const t = useTranslations("onboarding");
  const format = useFormatter();
  const { usage, models } = draft;
  const { caps } = usage;

  const setCap = (key: keyof typeof caps, value: string) => {
    const next = Number(value);
    update("usage", {
      caps: { ...caps, [key]: Number.isFinite(next) && next >= 0 ? next : 0 },
    });
  };

  // Look up the default model's price so we can project a cost at the caps.
  const [priceRow, setPriceRow] = React.useState<ModelOption | null>(null);
  const defaultId = models.default;
  React.useEffect(() => {
    let active = true;
    fetch("/api/models")
      .then((r) => r.json() as Promise<{ models?: ModelOption[] }>)
      .then((j) => {
        if (!active) return;
        setPriceRow((j.models ?? []).find((m) => m.id === defaultId) ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [defaultId]);

  const tokensPerTurn = Math.round((usage.estimate.simple + usage.estimate.complex) / 2);
  const est = priceRow
    ? estimateUsageCost({
        promptPerM: priceRow.promptPerM,
        completionPerM: priceRow.completionPerM,
        tokensPerTurn,
        perVisitorDailyTurns: caps.perVisitorDailyTurns,
        siteDailyTurns: caps.siteDailyTurns,
        siteDailyTokens: caps.siteDailyTokens,
      })
    : null;

  return (
    <div className="space-y-8">
      <p className="text-sm leading-relaxed text-muted-foreground">
        {t.rich("usage.intro", {
          your: (chunks) => <strong className="font-medium text-foreground">{chunks}</strong>,
        })}
      </p>

      {/* Enable toggle — borderless row with a subtle hover. */}
      <label
        htmlFor="usage-enabled"
        className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50"
      >
        <span className="space-y-0.5">
          <span className="flex items-center gap-2 text-sm font-medium">
            <ShieldCheck className="size-4 text-muted-foreground" aria-hidden />
            {t("usage.enforce.label")}
          </span>
          <span className="block text-xs text-muted-foreground">
            {t("usage.enforce.description")}
          </span>
        </span>
        <Switch
          id="usage-enabled"
          checked={usage.enabled}
          onCheckedChange={(checked) => update("usage", { enabled: checked })}
        />
      </label>

      {/* Caps */}
      <section className="grid gap-5 border-t border-border/50 pt-8 sm:grid-cols-3">
        <TextField
          id="cap-perVisitor"
          label={t("usage.caps.perVisitor.label")}
          type="number"
          inputMode="numeric"
          disabled={!usage.enabled}
          value={String(caps.perVisitorDailyTurns)}
          onChange={(v) => setCap("perVisitorDailyTurns", v)}
          hint={t("usage.caps.perVisitor.hint")}
        />
        <TextField
          id="cap-siteTurns"
          label={t("usage.caps.siteTurns.label")}
          type="number"
          inputMode="numeric"
          disabled={!usage.enabled}
          value={String(caps.siteDailyTurns)}
          onChange={(v) => setCap("siteDailyTurns", v)}
          hint={t("usage.caps.siteTurns.hint")}
        />
        <TextField
          id="cap-siteTokens"
          label={t("usage.caps.siteTokens.label")}
          type="number"
          inputMode="numeric"
          disabled={!usage.enabled}
          value={String(caps.siteDailyTokens)}
          onChange={(v) => setCap("siteDailyTokens", v)}
          hint={t("usage.caps.siteTokens.hint")}
        />
      </section>

      {/* Cost projection at the caps for the selected default model. */}
      {usage.enabled && est?.known ? (
        <div className="space-y-3 rounded-xl bg-muted/40 p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Coins className="size-4 text-muted-foreground" aria-hidden />
            {t("usage.cost.title")}
            {est.isFree ? (
              <span className="rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                {t("usage.cost.freeModel")}
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-lg font-semibold tabular-nums">
                {formatUsd(est.perVisitorUsd, format)}
                <span className="ms-0.5 text-xs font-normal text-muted-foreground">
                  {t("usage.cost.perDay")}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{t("usage.cost.perVisitorCaption")}</p>
            </div>
            <div>
              <div className="text-lg font-semibold tabular-nums">
                {formatUsd(est.siteUsd, format)}
                <span className="ms-0.5 text-xs font-normal text-muted-foreground">
                  {t("usage.cost.perDay")}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{t("usage.cost.siteWideCaption")}</p>
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {t.rich("usage.cost.footnote", {
              model: () => <span className="text-foreground">{priceRow?.name}</span>,
              tokens: format.number(tokensPerTurn),
            })}
          </p>
        </div>
      ) : null}

      {/* Limit message */}
      <TextAreaField
        id="usage-limitMessage"
        label={t("usage.limitMessage.label")}
        value={usage.limitMessage}
        onChange={(v) => update("usage", { limitMessage: v })}
        placeholder={t("usage.limitMessage.placeholder")}
        rows={3}
        disabled={!usage.enabled}
        hint={t("usage.limitMessage.hint")}
      />
    </div>
  );
}

export default UsageStep;
