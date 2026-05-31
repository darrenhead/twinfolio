"use client";

import type { UIMessage } from "ai";
import { HugeiconsIcon } from "@hugeicons/react";
import { BookOpen01Icon } from "@hugeicons/core-free-icons";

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
 * Small row of numbered source chips. Each chip's `title` reveals the source
 * name, match strength, and a snippet preview on hover — the visitor's
 * lightweight "where did this come from?" audit. No artifact panel: the
 * template keeps citations as quiet inline receipts.
 */
export function CitationStrip({ citations, className }: CitationStripProps) {
  if (citations.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <span className="text-muted-foreground inline-flex items-center gap-1 text-[12px] leading-none">
        <HugeiconsIcon
          icon={BookOpen01Icon}
          className="size-3.5 shrink-0 opacity-70"
          strokeWidth={1.75}
        />
        <span className="font-medium tabular-nums">
          {citations.length} {citations.length === 1 ? "source" : "sources"}
        </span>
      </span>
      {citations.map((c) => (
        <span
          key={c.n}
          title={citationTitle(c)}
          className={cn(
            "border-border/60 bg-card/60 text-muted-foreground inline-flex h-5 min-w-5 cursor-default items-center justify-center rounded-full border px-1.5",
            "text-[11px] font-semibold leading-none tabular-nums",
            "transition-colors duration-150",
            "hover:border-primary/40 hover:bg-primary/10 hover:text-foreground",
          )}
        >
          {c.n}
        </span>
      ))}
    </div>
  );
}

function citationTitle(c: Citation): string {
  const name = c.sourceName ?? "Untitled source";
  const match = `${Math.round(c.similarity * 100)}% match`;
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
