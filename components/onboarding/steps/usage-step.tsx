"use client";

import * as React from "react";
import { Coins, ShieldCheck } from "lucide-react";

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
        Your twin runs on <strong className="font-medium text-foreground">your</strong> AI budget.
        These caps stop a single visitor — or a busy day — from running it dry.
      </p>

      {/* Enable toggle — borderless row with a subtle hover. */}
      <label
        htmlFor="usage-enabled"
        className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50"
      >
        <span className="space-y-0.5">
          <span className="flex items-center gap-2 text-sm font-medium">
            <ShieldCheck className="size-4 text-muted-foreground" aria-hidden />
            Enforce usage limits
          </span>
          <span className="block text-xs text-muted-foreground">
            When off, the caps below are ignored and the chat is unmetered.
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
          label="Per-visitor / day"
          type="number"
          inputMode="numeric"
          disabled={!usage.enabled}
          value={String(caps.perVisitorDailyTurns)}
          onChange={(v) => setCap("perVisitorDailyTurns", v)}
          hint="Turns one visitor gets per day."
        />
        <TextField
          id="cap-siteTurns"
          label="Site turns / day"
          type="number"
          inputMode="numeric"
          disabled={!usage.enabled}
          value={String(caps.siteDailyTurns)}
          onChange={(v) => setCap("siteDailyTurns", v)}
          hint="Total turns across all visitors."
        />
        <TextField
          id="cap-siteTokens"
          label="Site tokens / day"
          type="number"
          inputMode="numeric"
          disabled={!usage.enabled}
          value={String(caps.siteDailyTokens)}
          onChange={(v) => setCap("siteDailyTokens", v)}
          hint="Total tokens budget per day."
        />
      </section>

      {/* Cost projection at the caps for the selected default model. */}
      {usage.enabled && est?.known ? (
        <div className="space-y-3 rounded-xl bg-muted/40 p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Coins className="size-4 text-muted-foreground" aria-hidden />
            Estimated cost at these caps
            {est.isFree ? (
              <span className="rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                Free model
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-lg font-semibold tabular-nums">
                {formatUsd(est.perVisitorUsd)}
                <span className="ml-0.5 text-xs font-normal text-muted-foreground">/day</span>
              </div>
              <p className="text-xs text-muted-foreground">Per visitor, at their cap</p>
            </div>
            <div>
              <div className="text-lg font-semibold tabular-nums">
                {formatUsd(est.siteUsd)}
                <span className="ml-0.5 text-xs font-normal text-muted-foreground">/day</span>
              </div>
              <p className="text-xs text-muted-foreground">Site-wide ceiling</p>
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Rough estimate using <span className="text-foreground">{priceRow?.name}</span> at ~
            {tokensPerTurn.toLocaleString()} tokens/turn — actual cost varies with message length.
          </p>
        </div>
      ) : null}

      {/* Limit message */}
      <TextAreaField
        id="usage-limitMessage"
        label="Limit-reached message"
        value={usage.limitMessage}
        onChange={(v) => update("usage", { limitMessage: v })}
        placeholder="This demo runs on the owner's own AI budget, which is spent for today. Please check back tomorrow."
        rows={3}
        disabled={!usage.enabled}
        hint="Shown to a visitor when any cap is reached."
      />
    </div>
  );
}

export default UsageStep;
