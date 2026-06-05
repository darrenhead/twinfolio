"use client";

import * as React from "react";
import { FileText, Loader2, Upload } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { uploadCorpusFiles } from "@/lib/corpus/client";

/**
 * Project Files — the per-project upload manager mounted inside the projects
 * editor (B3). Drop or pick `.md`/`.txt` files and they're saved to the corpus
 * as `project-<slug>-<name>` (see /api/corpus/upload), so the public project
 * page lists them as "file" sources and the twin grounds project chat on them.
 *
 * The file list is server-derived and passed in via `files` (the corpus store
 * is server-only); after an upload we call `onRefresh()` so the parent can
 * re-fetch + re-render the list. Degrades to a bare uploader when none exist.
 */
export function ProjectFiles({
  slug,
  files = [],
  onRefresh,
}: {
  slug: string;
  /** Server-derived `project-<slug>-*` basenames to display. */
  files?: string[];
  /** Called after a successful upload so the parent can refresh the list. */
  onRefresh?: () => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);

  const upload = React.useCallback(
    async (list: FileList | null) => {
      if (!list || list.length === 0) return;
      setBusy(true);
      const ok = await uploadCorpusFiles(list, slug);
      setBusy(false);
      if (ok) onRefresh?.();
    },
    [slug, onRefresh],
  );

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void upload(e.dataTransfer.files);
        }}
        className={cn(
          "rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
          dragging
            ? "border-primary bg-primary/5"
            : "border-border bg-muted/20 hover:border-primary/50",
        )}
      >
        <FileText className="text-muted-foreground/60 mx-auto size-6" aria-hidden />
        <p className="text-muted-foreground mt-2 text-sm">
          Drop <span className="font-mono text-[13px]">.md</span> /{" "}
          <span className="font-mono text-[13px]">.txt</span> files here, or
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="mt-2"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Upload className="size-4" aria-hidden />
          )}
          Upload files
        </Button>
        <p className="text-muted-foreground/70 mt-2 text-xs">
          Saved as <span className="font-mono">project-{slug}-…</span> and indexed with your corpus.
        </p>
      </div>

      {files.length > 0 ? (
        <ul className="divide-border border-border divide-y overflow-hidden rounded-xl border">
          {files.map((name) => (
            <li key={name} className="flex items-center gap-2.5 px-4 py-2.5">
              <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden />
              <span className="truncate font-mono text-[13px]">{name}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground px-1 text-sm">No files uploaded for this project yet.</p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".md,.mdx,.txt"
        multiple
        className="hidden"
        onChange={(e) => {
          void upload(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
