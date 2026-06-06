"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  FileText,
  Link2,
  Loader2,
  MoreHorizontal,
  Pencil,
  PenLine,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { cn } from "@/lib/utils";
import { isImageExt, isTextExt, type UploadAccept } from "@/lib/rag/corpus-formats";
import { uploadCorpusFiles, importCorpusUrl, renameCorpusFile } from "@/lib/corpus/client";

export type CorpusRow = { name: string; sizeKb: number; ext: string };

/**
 * Auto-managed docs the UI won't let you rename here — the persona `profile.md`
 * and any project doc (`project-<slug>.md` README + `project-<slug>-*` uploads).
 * Mirrors `isConventionFile()` in lib/rag/corpus-name.ts (the server enforces it).
 */
function isConventionFile(name: string): boolean {
  const lower = name.toLowerCase();
  return lower === "profile.md" || lower.startsWith("project-");
}

/** The filename without its extension — the default value when renaming. */
function basenameNoExt(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
}

/**
 * The corpus data view — a table of the documents your twin draws on, with one
 * Add menu (upload files · import a URL · write a note) and per-row open/delete.
 * Editing happens full-page at /admin/knowledge/[name], not in a side panel.
 * Degrades to a read-only listing when the corpus can't be written here.
 */
export function CorpusTable({
  files,
  canWrite,
  backend,
  upload,
  showAdd = true,
}: {
  files: CorpusRow[];
  canWrite: boolean;
  backend: "local" | "filesearch" | "none";
  /** What the upload picker accepts (per backend) + its hint label. */
  upload: UploadAccept;
  /** Show the inline Add menu. False when an external Add (e.g. the Knowledge
   *  header) owns it; drag-to-upload still works either way. */
  showAdd?: boolean;
}) {
  const router = useRouter();
  const refresh = React.useCallback(() => router.refresh(), [router]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [busy, setBusy] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  // The file awaiting delete confirmation (drives the AlertDialog); null = closed.
  const [pendingDelete, setPendingDelete] = React.useState<string | null>(null);
  const [showUrl, setShowUrl] = React.useState(false);
  const [url, setUrl] = React.useState("");
  const [filter, setFilter] = React.useState("");
  // Inline rename: which row is being renamed, its draft basename, and busy.
  const [renaming, setRenaming] = React.useState<string | null>(null);
  const [renameDraft, setRenameDraft] = React.useState("");
  const [savingRename, setSavingRename] = React.useState(false);

  const uploadFiles = React.useCallback(
    async (list: FileList | null) => {
      setBusy(true);
      const ok = await uploadCorpusFiles(list);
      setBusy(false);
      if (ok) refresh();
    },
    [refresh],
  );

  const importUrl = React.useCallback(async () => {
    setBusy(true);
    const ok = await importCorpusUrl(url);
    setBusy(false);
    if (ok) {
      setUrl("");
      setShowUrl(false);
      refresh();
    }
  }, [url, refresh]);

  const remove = React.useCallback(
    async (name: string) => {
      setDeleting(name);
      try {
        const res = await fetch("/api/corpus/files", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
        const data = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
        if (!res.ok) {
          toast.error(data?.message ?? data?.error ?? "Couldn't delete the file.");
          return;
        }
        toast.success(`Removed ${name}`);
        refresh();
      } catch {
        toast.error("Network error — couldn't delete.");
      } finally {
        setDeleting(null);
      }
    },
    [refresh],
  );

  // Confirmed deletion: run the delete, then close the dialog (the row's spinner
  // is driven by `deleting`; success removes the row on refresh).
  const confirmDelete = React.useCallback(async () => {
    if (!pendingDelete) return;
    await remove(pendingDelete);
    setPendingDelete(null);
  }, [pendingDelete, remove]);

  const startRename = React.useCallback((name: string) => {
    setRenaming(name);
    setRenameDraft(basenameNoExt(name));
  }, []);

  const cancelRename = React.useCallback(() => {
    setRenaming(null);
    setRenameDraft("");
  }, []);

  const commitRename = React.useCallback(
    async (oldName: string) => {
      const next = renameDraft.trim();
      // No-op (empty or unchanged basename) just closes the editor.
      if (!next || next === basenameNoExt(oldName)) {
        cancelRename();
        return;
      }
      // Re-attach the original extension — the editor only edits the stem, so a
      // ".txt" stays ".txt" (never silently coerced to ".md") and a dotted stem
      // like "my.notes.md" isn't misread as having a ".notes" extension.
      const dot = oldName.lastIndexOf(".");
      const target = next + (dot > 0 ? oldName.slice(dot) : "");
      setSavingRename(true);
      const ok = await renameCorpusFile(oldName, target);
      setSavingRename(false);
      if (ok) {
        cancelRename();
        refresh();
      }
    },
    [renameDraft, cancelRename, refresh],
  );

  const shown = filter.trim()
    ? files.filter((f) => f.name.toLowerCase().includes(filter.trim().toLowerCase()))
    : files;

  return (
    <div
      className={cn("relative space-y-4", dragging && "rounded-xl outline-2 outline-dashed outline-primary/60")}
      onDragOver={
        canWrite
          ? (e) => {
              e.preventDefault();
              setDragging(true);
            }
          : undefined
      }
      onDragLeave={canWrite ? () => setDragging(false) : undefined}
      onDrop={
        canWrite
          ? (e) => {
              e.preventDefault();
              setDragging(false);
              void uploadFiles(e.dataTransfer.files);
            }
          : undefined
      }
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-muted-foreground text-sm">
          {files.length} item{files.length === 1 ? "" : "s"}
          {canWrite ? null : " · read-only here"}
        </div>
        <div className="flex items-center gap-2">
          {files.length > 8 ? (
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter…"
              className="h-9 w-36 sm:w-48"
            />
          ) : null}
          {canWrite && showAdd ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" size="sm" disabled={busy}>
                  {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                  Add
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem
                  onSelect={() => {
                    setTimeout(() => fileInputRef.current?.click(), 0);
                  }}
                >
                  <Upload className="size-4" aria-hidden />
                  Upload files
                  <span className="text-muted-foreground/70 ml-auto text-[11px]">
                    {upload.hint}
                  </span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    setShowUrl(true);
                  }}
                >
                  <Link2 className="size-4" aria-hidden />
                  Import from URL
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => router.push("/admin/knowledge/new")}>
                  <Pencil className="size-4" aria-hidden />
                  Write a note
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      {/* Inline URL importer */}
      {canWrite && showUrl ? (
        <div className="bg-muted/30 flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
          <Link2 className="text-muted-foreground hidden size-4 shrink-0 sm:block" aria-hidden />
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void importUrl();
            }}
            placeholder="https://example.com/article"
            inputMode="url"
            autoFocus
            className="h-9 flex-1"
          />
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" onClick={() => void importUrl()} disabled={busy || !url.trim()}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Fetch &amp; save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowUrl(false);
                setUrl("");
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {/* Table / empty state */}
      {files.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 px-6 py-12 text-center">
          <FileText className="text-muted-foreground/60 mx-auto size-7" aria-hidden />
          <p className="text-foreground mt-3 text-sm font-medium">No memories yet</p>
          <p className="text-muted-foreground mx-auto mt-1 max-w-sm text-sm">
            {canWrite
              ? "Add a document, import a URL, or interview your twin by voice — everything here grounds its answers."
              : "Add documents (.md / .txt / .pdf / .docx / images …) to content/ in the repo to give your twin something to ground on."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Knowledge documents</caption>
            <thead>
              <tr className="border-b border-border bg-muted/30 text-left">
                <th scope="col" className="text-muted-foreground px-4 py-2.5 font-medium">Name</th>
                <th scope="col" className="text-muted-foreground hidden px-3 py-2.5 font-medium sm:table-cell">Type</th>
                <th scope="col" className="text-muted-foreground px-3 py-2.5 text-right font-medium">Size</th>
                <th scope="col" className="w-10 px-2 py-2.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((f) => {
                const isText = isTextExt(f.name);
                const href = `/admin/knowledge/${encodeURIComponent(f.name)}`;
                // How a non-text file grounds answers, by backend:
                //  • File Search → everything is indexed natively (no badge)
                //  • Local → images index via an AI caption (an approximation);
                //    PDFs/Office docs aren't indexed at all
                //  • None → nothing is indexed
                const indexNote =
                  isText || backend === "filesearch"
                    ? null
                    : isImageExt(f.name) && backend === "local"
                      ? {
                          label: "AI caption",
                          amber: false,
                          tip: "Searchable via an AI caption of the image — an approximation. For true image embeddings, switch the retrieval backend to File Search.",
                        }
                      : {
                          label: "Not indexed",
                          amber: true,
                          tip: "This format only grounds under the File Search backend.",
                        };
                // Renamable: writable, a text doc, and not an auto-managed file.
                const canRename = canWrite && isText && !isConventionFile(f.name);
                const isRenaming = renaming === f.name;
                return (
                  <tr key={f.name} className="border-b border-border last:border-0 hover:bg-accent/40">
                    <td className="px-4 py-2.5">
                      {isRenaming ? (
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden />
                          <Input
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void commitRename(f.name);
                              if (e.key === "Escape") cancelRename();
                            }}
                            disabled={savingRename}
                            autoFocus
                            aria-label={`Rename ${f.name}`}
                            className="h-8 flex-1 font-mono text-[13px]"
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void commitRename(f.name)}
                            disabled={savingRename || !renameDraft.trim()}
                          >
                            {savingRename ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                            Save
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={cancelRename} disabled={savingRename}>
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Link href={href} className="group flex min-w-0 items-center gap-2.5">
                          <FileText
                            className={cn("size-4 shrink-0", isText ? "text-muted-foreground" : "text-primary/70")}
                            aria-hidden
                          />
                          <span className="truncate font-mono text-[13px] group-hover:underline">{f.name}</span>
                          {indexNote ? (
                            <Badge
                              variant="outline"
                              title={indexNote.tip}
                              className={cn(
                                "shrink-0 text-[10px]",
                                indexNote.amber
                                  ? "text-amber-600 dark:text-amber-500 border-amber-500/40"
                                  : "text-primary border-primary/40",
                              )}
                            >
                              {indexNote.label}
                            </Badge>
                          ) : null}
                        </Link>
                      )}
                    </td>
                    <td className="hidden px-3 py-2.5 sm:table-cell">
                      <Badge variant="secondary" className="text-[10px] uppercase">
                        {f.ext.replace(/^\./, "") || "—"}
                      </Badge>
                    </td>
                    <td className="text-muted-foreground px-3 py-2.5 text-right tabular-nums">{f.sizeKb} KB</td>
                    <td className="px-2 py-2.5 text-right">
                      <RowActions
                        href={href}
                        canWrite={canWrite}
                        canRename={canRename}
                        deleting={deleting === f.name}
                        onRename={() => startRename(f.name)}
                        onDelete={() => setPendingDelete(f.name)}
                      />
                    </td>
                  </tr>
                );
              })}
              {shown.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-muted-foreground px-4 py-6 text-center text-sm">
                    No matches for “{filter}”.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={upload.accept}
        multiple
        className="hidden"
        onChange={(e) => {
          void uploadFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this document?"
        description={
          <>
            <span className="text-foreground font-mono">{pendingDelete}</span>{" "}
            will be removed from your corpus and your twin&rsquo;s memory will be re-indexed without
            it. This can&rsquo;t be undone.
          </>
        }
        confirmLabel="Delete"
        busy={deleting !== null}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}

function RowActions({
  href,
  canWrite,
  canRename,
  deleting,
  onRename,
  onDelete,
}: {
  href: string;
  canWrite: boolean;
  /** Whether Rename is offered — false for auto-managed (convention) docs. */
  canRename: boolean;
  deleting: boolean;
  onRename: () => void;
  onDelete: () => void;
}) {
  if (!canWrite) {
    return (
      <Link
        href={href}
        aria-label="View"
        className="text-muted-foreground hover:text-foreground inline-flex size-8 items-center justify-center rounded-md transition-colors"
      >
        <Pencil className="size-4" aria-hidden />
      </Link>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Actions"
          disabled={deleting}
          className="text-muted-foreground hover:text-foreground hover:bg-accent inline-flex size-8 items-center justify-center rounded-md transition-colors disabled:opacity-50"
        >
          {deleting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MoreHorizontal className="size-4" aria-hidden />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem asChild>
          <Link href={href}>
            <Pencil className="size-4" aria-hidden />
            Open
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!canRename}
          onSelect={canRename ? onRename : undefined}
        >
          <PenLine className="size-4" aria-hidden />
          Rename
          {canRename ? null : (
            <span className="text-muted-foreground/70 ml-auto text-[11px]">Auto-managed</span>
          )}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 className="size-4" aria-hidden />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
