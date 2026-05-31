"use client";

import { ShieldCheck } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { TextAreaField, TextField } from "@/components/onboarding/fields";
import { Switch } from "@/components/ui/switch";

/**
 * Usage step — daily caps that protect the owner's AI budget. Caps are stored
 * as numbers; the limit message is shown to visitors once a cap is hit.
 */
export function UsageStep({ draft, update }: StepProps) {
  const { usage } = draft;
  const { caps } = usage;

  const setCap = (key: keyof typeof caps, value: string) => {
    const next = Number(value);
    update("usage", {
      caps: { ...caps, [key]: Number.isFinite(next) && next >= 0 ? next : 0 },
    });
  };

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
