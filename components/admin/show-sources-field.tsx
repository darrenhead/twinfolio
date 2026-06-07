"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { useConfigEditor } from "@/app/admin/_lib";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

/**
 * Toggle `config.site.showSources` from the Knowledge area. When on, visitors
 * see the numbered "sources" receipts (and can open the source panel) for each
 * grounded answer. When off, the twin still grounds in the corpus but reveals
 * nothing about what it pulled from — a privacy switch. Saves on flip.
 *
 * Self-contained (standalone `useConfigEditor`, no provider) and chrome-free —
 * the consumer wraps it in whatever card/section it needs.
 */
export function ShowSourcesField() {
  const { config, setConfig, state, save } = useConfigEditor();
  const t = useTranslations("adminSettings");

  if (!config) {
    return <p className="text-muted-foreground text-sm">{t("showSources.loading")}</p>;
  }

  const toggle = (v: boolean) => {
    const next = { ...config, site: { ...config.site, showSources: v } };
    setConfig(next);
    void save(next);
  };

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-1">
        <Label htmlFor="show-sources" className="cursor-pointer">
          {t("showSources.label")}
        </Label>
        <p className="text-muted-foreground text-xs leading-relaxed">
          {t("showSources.description")}
        </p>
      </div>
      <div className="flex items-center gap-2 pt-0.5">
        {state === "saving" ? (
          <Loader2 className="text-muted-foreground size-3.5 animate-spin" aria-hidden />
        ) : null}
        <Switch id="show-sources" checked={config.site.showSources} onCheckedChange={toggle} />
      </div>
    </div>
  );
}
