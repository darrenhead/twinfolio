"use client";

import { ShieldCheck } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

/**
 * Usage step — daily caps that protect the owner's AI budget. Caps are stored
 * as numbers; the limit message is shown to visitors once a cap is hit.
 */
export function UsageStep({ draft, update }: StepProps) {
  const { usage } = draft;
  const { caps } = usage;

  const setCap = (key: keyof typeof caps, value: number) =>
    update("usage", { caps: { ...caps, [key]: value } });

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">Usage &amp; limits</h2>
        <p className="text-sm text-muted-foreground">
          Your twin runs on <strong className="font-medium text-foreground">your</strong> AI budget.
          These caps stop a single visitor — or a busy day — from running it dry.
        </p>
      </header>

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
        <CapField
          id="cap-perVisitor"
          label="Per-visitor / day"
          hint="Turns one visitor gets per day."
          value={caps.perVisitorDailyTurns}
          disabled={!usage.enabled}
          onChange={(v) => setCap("perVisitorDailyTurns", v)}
        />
        <CapField
          id="cap-siteTurns"
          label="Site turns / day"
          hint="Total turns across all visitors."
          value={caps.siteDailyTurns}
          disabled={!usage.enabled}
          onChange={(v) => setCap("siteDailyTurns", v)}
        />
        <CapField
          id="cap-siteTokens"
          label="Site tokens / day"
          hint="Total tokens budget per day."
          value={caps.siteDailyTokens}
          disabled={!usage.enabled}
          onChange={(v) => setCap("siteDailyTokens", v)}
        />
      </section>

      {/* Limit message */}
      <div className="space-y-1.5">
        <Label htmlFor="usage-limitMessage">Limit-reached message</Label>
        <Textarea
          id="usage-limitMessage"
          value={usage.limitMessage}
          onChange={(e) => update("usage", { limitMessage: e.target.value })}
          placeholder="This demo runs on the owner's own AI budget, which is spent for today. Please check back tomorrow."
          rows={3}
          disabled={!usage.enabled}
        />
        <p className="text-xs text-muted-foreground">
          Shown to a visitor when any cap is reached.
        </p>
      </div>
    </div>
  );
}

function CapField({
  id,
  label,
  hint,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        value={Number.isFinite(value) ? value : 0}
        disabled={disabled}
        onChange={(e) => {
          const next = Number(e.target.value);
          onChange(Number.isFinite(next) && next >= 0 ? next : 0);
        }}
      />
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default UsageStep;
