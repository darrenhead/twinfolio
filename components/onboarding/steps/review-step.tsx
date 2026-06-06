"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import type { StepProps } from "@/components/onboarding/types";
import { PRESETS } from "@/lib/theme/presets";
import { cn } from "@/lib/utils";

/**
 * Review step — a read-only summary of the working draft before saving. The
 * Save button itself lives in the wizard footer (Agent A); this step only
 * reassures the owner about what's about to happen.
 */
export function ReviewStep({ draft, themePayload, serverFlags }: StepProps) {
  const t = useTranslations("onboarding");
  const { persona, site, models } = draft;
  const { hasOpenRouter, hasGemini, storeName, contentFiles, storeLabel } = serverFlags;

  const themeName =
    themePayload != null
      ? (PRESETS.find((p) => p.payload === themePayload)?.name ?? t("review.customTheme"))
      : t("review.unchangedTheme");

  return (
    <div className="space-y-8">
      {/* Identity — site name + tagline are inferred from these. */}
      <Section title={t("review.sections.identity")}>
        <Row label={t("review.rows.name")} value={persona.name || "—"} />
        <Row label={t("review.rows.role")} value={persona.role || "—"} />
      </Section>

      {/* Look */}
      <Section title={t("review.sections.look")}>
        <Row label={t("review.rows.theme")} value={themeName} />
        <Row
          label={t("review.rows.poweredBy")}
          value={site.poweredBy ? t("review.values.shown") : t("review.values.hidden")}
        />
      </Section>

      {/* Models */}
      <Section title={t("review.sections.models")}>
        <Row label={t("review.rows.default")} value={models.default} mono />
      </Section>

      {/* Corpus & keys */}
      <Section title={t("review.sections.memoryAndKeys")}>
        <StatusRow ok={hasOpenRouter} label={t("review.rows.openrouterKey")} />
        <StatusRow ok={hasGemini} label={t("review.rows.geminiKey")} />
        <StatusRow
          ok={storeName.trim().length > 0}
          label={t("review.rows.fileSearchStore")}
          detail={storeName.trim().length > 0 ? storeName : t("review.values.notProvisioned")}
          mono={storeName.trim().length > 0}
        />
        <Row label={t("review.rows.contentSource")} value={storeLabel || t("review.values.localFiles")} />
        <Row
          label={t("review.rows.indexableFiles")}
          value={t("review.values.fileCount", { count: contentFiles })}
        />
      </Section>

      {/* Reassurance */}
      <div className="rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">
        <p>
          {themePayload != null
            ? t("review.reassurance.withTheme")
            : t("review.reassurance.noTheme")}
        </p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{title}</h3>
      <dl className="divide-y divide-border/40">{children}</dl>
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
    <div className="flex items-center justify-between gap-4 py-2.5">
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
  const t = useTranslations("onboarding");
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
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
          <CheckCircle2 className="size-4 shrink-0 text-primary" aria-label={t("review.status.ready")} />
        ) : (
          <XCircle className="size-4 shrink-0 text-muted-foreground" aria-label={t("review.status.missing")} />
        )}
      </dd>
    </div>
  );
}

export default ReviewStep;
