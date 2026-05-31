"use client";

import { CheckCircle2, XCircle } from "lucide-react";

import type { StepProps } from "@/components/onboarding/types";
import { PRESETS } from "@/lib/theme/presets";
import { cn } from "@/lib/utils";

/**
 * Review step — a read-only summary of the working draft before saving. The
 * Save button itself lives in the wizard footer (Agent A); this step only
 * reassures the owner about what's about to happen.
 */
export function ReviewStep({ draft, themePayload, serverFlags }: StepProps) {
  const { persona, site, models } = draft;
  const { hasOpenRouter, hasGemini, storeName, contentFiles, storeLabel } = serverFlags;

  const themeName =
    themePayload != null
      ? (PRESETS.find((p) => p.payload === themePayload)?.name ?? "Custom theme")
      : "Unchanged (current theme)";

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight">Review &amp; save</h2>
        <p className="text-sm text-muted-foreground">
          Here&rsquo;s what we&rsquo;ll write to your config. Use the Save button below to apply it.
        </p>
      </header>

      {/* Identity */}
      <Section title="Identity">
        <Row label="Name" value={persona.name || "—"} />
        <Row label="Role" value={persona.role || "—"} />
        <Row label="Site name" value={site.name || "—"} />
        <Row label="Tagline" value={site.tagline || "—"} />
      </Section>

      {/* Look */}
      <Section title="Look">
        <Row label="Theme" value={themeName} />
        <Row label="Powered-by credit" value={site.poweredBy ? "Shown" : "Hidden"} />
      </Section>

      {/* Models */}
      <Section title="Models">
        <Row label="Default" value={models.default} mono />
        <Row label="Cheap" value={models.presets.cheap} mono />
        <Row label="Balanced" value={models.presets.balanced} mono />
        <Row label="Best" value={models.presets.best} mono />
      </Section>

      {/* Corpus & keys */}
      <Section title="Memory & keys">
        <StatusRow ok={hasOpenRouter} label="OpenRouter key" />
        <StatusRow ok={hasGemini} label="Gemini key" />
        <StatusRow
          ok={storeName.trim().length > 0}
          label="File Search store"
          detail={storeName.trim().length > 0 ? storeName : "Not provisioned"}
          mono={storeName.trim().length > 0}
        />
        <Row label="Content source" value={storeLabel || "Local files"} />
        <Row
          label="Indexable files"
          value={`${contentFiles} file${contentFiles === 1 ? "" : "s"}`}
        />
      </Section>

      {/* Reassurance */}
      <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
        <p>
          Saving writes your config and{" "}
          {themePayload != null ? "applies the chosen theme, then " : ""}
          takes you to your live site. Nothing is published until you save, and you can re-run this
          setup or tweak anything later from the admin area.
        </p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <dl className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        {children}
      </dl>
    </section>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 bg-card px-4 py-2.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "min-w-0 truncate text-right text-sm font-medium",
          mono && "font-mono text-xs",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function StatusRow({
  ok,
  label,
  detail,
  mono,
}: {
  ok: boolean;
  label: string;
  detail?: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 bg-card px-4 py-2.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-right">
        {detail ? (
          <span
            className={cn("min-w-0 truncate text-sm font-medium", mono && "font-mono text-xs")}
          >
            {detail}
          </span>
        ) : null}
        {ok ? (
          <CheckCircle2 className="size-4 shrink-0 text-primary" aria-label="Ready" />
        ) : (
          <XCircle className="size-4 shrink-0 text-muted-foreground" aria-label="Missing" />
        )}
      </dd>
    </div>
  );
}

export default ReviewStep;
