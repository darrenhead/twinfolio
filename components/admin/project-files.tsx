"use client";

import * as React from "react";
import { FileText, Loader2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { uploadCorpusFiles } from "@/lib/corpus/client";

/** Fetch a project's uploaded files; null on error so the caller keeps its list. */
async function fetchProjectFiles(slug: string): Promise<string[] | null> {
  try {
    const res = await fetch(`/api/corpus/files?slug=${encodeURIComponent(slug)}`, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { files?: string[] };
    return Array.isArray(data.files) ? data.files : [];
  } catch {
    return null;
  }
}

/**
 * Project Files — the per-project upload manager mounted inside the projects
 * editor (B3). Drop or pick `.md`/`.txt` files and they're saved to the corpus
 * as `project-<slug>-<name>` (see /api/corpus/upload), so the public project
 * page lists them as "file" sources and the twin grounds project chat on them.
 *
 * The list is fetched from GET /api/corpus/files?slug=<slug> on mount and after
 * each upload (the corpus store is server-only). `onRefresh` is an optional
 * extra hook for the parent. Degrades to a bare uploader when none exist.
 */
export function ProjectFiles({
  slug,
  onRefresh,
}: {
  slug: string;
  /** Optional extra callback after a successful upload (e.g. router.refresh). */
  onRefresh?: () => void;
}) {
  const t = useTranslations("adminKnowledge");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const [files, setFiles] = React.useState<string[]>([]);

  // Load the list on mount + whenever the slug changes. setState lives in the
  // async .then (never synchronous in the effect body); the flag drops a late
  // response after unmount / a slug change.
  React.useEffect(() => {
    let active = true;
    void fetchProjectFiles(slug).then((list) => {
      if (active && list) setFiles(list);
    });
    return () => {
      active = false;
    };
  }, [slug]);

  const upload = React.useCallback(
    async (list: FileList | null) => {
      if (!list || list.length === 0) return;
      setBusy(true);
      const ok = await uploadCorpusFiles(list, slug);
      setBusy(false);
      if (ok) {
        const next = await fetchProjectFiles(slug);
        if (next) setFiles(next);
        onRefresh?.();
      }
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
          {t.rich("dropzone.prompt", {
            md: () => <span className="font-mono text-[13px]">.md</span>,
            txt: () => <span className="font-mono text-[13px]">.txt</span>,
          })}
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
          {t("dropzone.uploadFiles")}
        </Button>
        <p className="text-muted-foreground/70 mt-2 text-xs">
          {t.rich("dropzone.savedAs", {
            pattern: () => <span className="font-mono">project-{slug}-…</span>,
          })}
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
        <p className="text-muted-foreground px-1 text-sm">{t("dropzone.noFiles")}</p>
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
