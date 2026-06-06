"use client";

import { useState } from "react";
import type { UIMessage } from "ai";
import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import { BookOpen01Icon } from "@hugeicons/core-free-icons";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** A single grounding source surfaced by the chat API as a `data-citation` part. */
export type Citation = {
  n: number;
  sourceName: string | null;
  snippet: string;
  similarity: number;
};

type CitationStripProps = {
  citations: Citation[];
  className?: string;
};

/**
 * Numbered source chips below an assistant turn. Clicking the "N sources" label
 * or any chip opens a right-side panel listing each source — its document name,
 * match strength, and the matched snippet (the visitor's "where did this come
 * from?" receipt). Hover still shows a quick title tooltip.
 *
 * When the owner hides sources (config.site.showSources = false), the chat API
 * streams no `data-citation` parts, so this renders nothing.
 */
export function CitationStrip({ citations, className }: CitationStripProps) {
  const t = useTranslations("chat");
  const [open, setOpen] = useState(false);
  if (citations.length === 0) return null;

  return (
    <>
      <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-[12px] leading-none transition-colors"
          aria-label={t("citations.viewSources", { count: citations.length })}
        >
          <HugeiconsIcon
            icon={BookOpen01Icon}
            className="size-3.5 shrink-0 opacity-70"
            strokeWidth={1.75}
          />
          <span className="font-medium tabular-nums">
            {t("citations.sourceCount", { count: citations.length })}
          </span>
        </button>
        {citations.map((c) => (
          <button
            key={c.n}
            type="button"
            onClick={() => setOpen(true)}
            title={citationTitle(c, t)}
            aria-label={t("citations.sourceLabel", {
              n: c.n,
              name: c.sourceName ?? t("citations.untitledShort"),
            })}
            className={cn(
              "border-border/60 bg-card/60 text-muted-foreground inline-flex h-5 min-w-5 items-center justify-center rounded-full border px-1.5",
              "text-[11px] font-semibold leading-none tabular-nums",
              "transition-colors duration-150",
              "hover:border-primary/40 hover:bg-primary/10 hover:text-foreground",
            )}
          >
            {c.n}
          </button>
        ))}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-border border-b">
            <SheetTitle>
              {t("citations.sourceCount", { count: citations.length })}
            </SheetTitle>
            <SheetDescription>
              {t("citations.panelDescription")}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {citations.map((c) => (
              <div key={c.n} className="border-border rounded-lg border p-3">
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="bg-primary/10 text-primary inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums">
                    {c.n}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {c.sourceName ?? t("citations.untitledSource")}
                  </span>
                  <span className="text-muted-foreground shrink-0 text-[11px] tabular-nums">
                    {t("citations.match", { percent: Math.round(c.similarity * 100) })}
                  </span>
                </div>
                <p className="text-muted-foreground text-[13px] leading-relaxed">{c.snippet}</p>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function citationTitle(
  c: Citation,
  t: ReturnType<typeof useTranslations>,
): string {
  const name = c.sourceName ?? t("citations.untitledSource");
  const match = t("citations.match", { percent: Math.round(c.similarity * 100) });
  const snippet = c.snippet ? `\n\n${c.snippet}` : "";
  return `${name} · ${match}${snippet}`;
}

type CitationDataPart = {
  type: "data-citation";
  id?: string;
  data: {
    n?: number;
    sourceName?: string | null;
    snippet?: string;
    similarity?: number;
  };
};

function isCitationPart(part: unknown): part is CitationDataPart {
  if (!part || typeof part !== "object") return false;
  if ((part as { type?: unknown }).type !== "data-citation") return false;
  const data = (part as { data?: unknown }).data;
  return !!data && typeof data === "object";
}

/**
 * Pull every `data-citation` part out of a UIMessage's parts array. Stable
 * order — we trust the server's enumeration. Falls back to the array index
 * for the source number when the part omits `n`.
 */
export function extractCitations(message: UIMessage): Citation[] {
  const out: Citation[] = [];
  let i = 0;
  for (const part of message.parts) {
    if (!isCitationPart(part)) continue;
    const d = part.data;
    out.push({
      n: typeof d.n === "number" ? d.n : i + 1,
      sourceName: d.sourceName ?? null,
      snippet: typeof d.snippet === "string" ? d.snippet : "",
      similarity: typeof d.similarity === "number" ? d.similarity : 0,
    });
    i++;
  }
  return out;
}
