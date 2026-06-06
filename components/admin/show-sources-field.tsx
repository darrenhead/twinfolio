"use client";

import { Loader2 } from "lucide-react";

import { useConfigEditor } from "@/app/admin/_lib";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

/**
 * Toggle `config.site.showSources` from Settings → Keys & retrieval. When on,
 * visitors see the numbered "sources" receipts (and can open the source panel)
 * for each grounded answer. When off, the twin still grounds in the corpus but
 * reveals nothing about what it pulled from — a privacy switch. Saves on flip.
 */
export function ShowSourcesField() {
  const { config, setConfig, state, save } = useConfigEditor();

  if (!config) {
    return <p className="text-muted-foreground text-sm">Loading…</p>;
  }

  const toggle = (v: boolean) => {
    const next = { ...config, site: { ...config.site, showSources: v } };
    setConfig(next);
    void save(next);
  };

  return (
    <div className="border-border flex items-start justify-between gap-4 border-t pt-4">
      <div className="space-y-1">
        <Label htmlFor="show-sources" className="cursor-pointer">
          Show sources in chat
        </Label>
        <p className="text-muted-foreground text-xs leading-relaxed">
          Let visitors see the numbered source receipts each answer is grounded in (click a number
          to open the matched passages). Turn off for privacy — your twin still uses your corpus, it
          just won&rsquo;t reveal what it pulled from.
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
