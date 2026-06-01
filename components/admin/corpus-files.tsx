"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Database, FilePlus2, FileText, Loader2, Pencil, Trash2, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CorpusEditor, NEW_FILE } from "@/components/admin/corpus-editor";
import { cn } from "@/lib/utils";

type CorpusFile = { name: string; sizeKb: number };

/**
 * Corpus file manager for the admin — upload, list, delete, and index files
 * in content/. Writes are dev-only (the prod fs is read-only), so when
 * `canWrite` is false it degrades to a read-only listing.
 */
export function CorpusFiles({
  files,
  canWrite,
  hasGemini,
  provisioned,
}: {
  files: CorpusFile[];
  canWrite: boolean;
  hasGemini: boolean;
  provisioned: boolean;
}) {
  const router = useRouter();
  const refresh = React.useCallback(() => router.refresh(), [router]);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  const [provisioning, setProvisioning] = React.useState(false);
  // null = editor closed · NEW_FILE = create · else the filename being viewed/edited.
  const [target, setTarget] = React.useState<string | null>(null);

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

  const index = React.useCallback(async () => {
    setProvisioning(true);
    try {
      const res = await fetch("/api/corpus/provision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => null)) as
        | { indexed?: number; reused?: boolean; message?: string; error?: string }
        | null;
      if (!res.ok) {
        toast.error(data?.message ?? data?.error ?? "Couldn't index.");
        return;
      }
      toast.success(data?.reused ? "Re-indexed into your store" : "Indexed into a new store", {
        description: data?.indexed != null ? `${data.indexed} item${data.indexed === 1 ? "" : "s"}.` : undefined,
      });
      refresh();
    } catch {
      toast.error("Network error — couldn't index.");
    } finally {
      setProvisioning(false);
    }
  }, [refresh]);

  return (
    <div className="space-y-4">
      {canWrite ? (
        <div className="space-y-3">
          <UploadZone onUploaded={refresh} />
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setTarget(NEW_FILE)}>
              <FilePlus2 className="size-4" aria-hidden />
              New file
            </Button>
            <span className="text-muted-foreground/80 text-xs">
              Write a markdown note directly — no upload needed.
            </span>
          </div>
        </div>
      ) : null}

      {files.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
          No corpus files yet. {canWrite ? "Drop one above, or create a new file" : "Add .md / .txt / .pdf to content/"} to
          give your twin something to ground on.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {files.map((f) => (
            <li key={f.name} className="flex items-center justify-between gap-3 pr-4 text-sm">
              <button
                type="button"
                onClick={() => setTarget(f.name)}
                className="group flex min-w-0 flex-1 items-center gap-2 py-2.5 pl-4 text-left transition-colors hover:text-foreground"
                aria-label={`${canWrite ? "Edit" : "View"} ${f.name}`}
              >
                <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="truncate font-mono group-hover:underline">{f.name}</span>
              </button>
              <span className="flex shrink-0 items-center gap-3">
                <span className="tabular-nums text-muted-foreground">{f.sizeKb} KB</span>
                {canWrite ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setTarget(f.name)}
                      aria-label={`Edit ${f.name}`}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Pencil className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(f.name)}
                      disabled={deleting === f.name}
                      aria-label={`Delete ${f.name}`}
                      className="text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                    >
                      {deleting === f.name ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                      ) : (
                        <Trash2 className="size-4" aria-hidden />
                      )}
                    </button>
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}

      {files.length > 0 && hasGemini ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="sm" onClick={index} disabled={provisioning}>
            {provisioning ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Indexing…
              </>
            ) : (
              <>
                <Database className="size-4" aria-hidden />
                {provisioned ? "Re-index" : "Index now"}
              </>
            )}
          </Button>
          <p className="text-xs text-muted-foreground">
            {provisioned
              ? "Re-runs indexing into your existing File Search store."
              : "Creates a File Search store and indexes these files."}
          </p>
        </div>
      ) : files.length > 0 && !hasGemini ? (
        <p className="text-xs text-muted-foreground">
          Add a Gemini key (env) to index these into a File Search store.
        </p>
      ) : null}

      <CorpusEditor
        target={target}
        onClose={() => setTarget(null)}
        onSaved={refresh}
        hasGemini={hasGemini}
        canWrite={canWrite}
      />
    </div>
  );
}

function UploadZone({ onUploaded }: { onUploaded: () => void }) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const upload = React.useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const form = new FormData();
      Array.from(files).forEach((f) => form.append("files", f));
      setBusy(true);
      try {
        const res = await fetch("/api/corpus/upload", { method: "POST", body: form });
        const data = (await res.json().catch(() => null)) as { count?: number; message?: string; error?: string } | null;
        if (!res.ok) {
          toast.error(data?.message ?? data?.error ?? "Couldn't add those files.");
          return;
        }
        toast.success(`Added ${data?.count ?? 0} file${data?.count === 1 ? "" : "s"}.`);
        onUploaded();
      } catch {
        toast.error("Network error — couldn't upload.");
      } finally {
        setBusy(false);
      }
    },
    [onUploaded],
  );

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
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
          "flex w-full items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30",
          dragging
            ? "border-primary bg-primary/5 text-primary"
            : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
        )}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Upload className="size-4" aria-hidden />
        )}
        <span>
          {busy ? "Uploading…" : "Drop files or click to browse"}
          <span className="text-muted-foreground/70"> · .md, .txt, .pdf</span>
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".md,.mdx,.txt,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          void upload(e.target.files);
          e.target.value = "";
        }}
      />
    </>
  );
}
