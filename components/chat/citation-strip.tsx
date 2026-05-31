"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import type { CitationData } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Numbered source chips shown beneath an assistant message. Clicking a chip
 * expands its snippet inline. Sources come from `data-citation` UIMessage parts.
 */
export function CitationStrip({ citations }: { citations: CitationData[] }) {
  const [open, setOpen] = useState<number | null>(null);

  if (citations.length === 0) return null;

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Sources
        </span>
        {citations.map((c) => {
          const isOpen = open === c.n;
          return (
            <button
              key={c.n}
              type="button"
              onClick={() => setOpen(isOpen ? null : c.n)}
              aria-expanded={isOpen}
              title={c.sourceName ?? `Source ${c.n}`}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] transition-colors",
                isOpen
                  ? "border-primary/50 bg-primary/10 text-foreground"
                  : "bg-muted/50 text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <span className="flex size-3.5 items-center justify-center rounded-full bg-primary/15 text-[9px] font-semibold text-foreground">
                {c.n}
              </span>
              <FileText className="size-3" />
              <span className="max-w-[10rem] truncate">{c.sourceName ?? "Source"}</span>
            </button>
          );
        })}
      </div>

      {open !== null
        ? citations
            .filter((c) => c.n === open)
            .map((c) => (
              <div
                key={c.n}
                className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">
                    [{c.n}] {c.sourceName ?? "Source"}
                  </span>
                  {typeof c.similarity === "number" ? (
                    <span className="text-[10px] tabular-nums">
                      {Math.round(c.similarity * 100)}% match
                    </span>
                  ) : null}
                </div>
                <p className="whitespace-pre-wrap">{c.snippet}</p>
              </div>
            ))
        : null}
    </div>
  );
}
