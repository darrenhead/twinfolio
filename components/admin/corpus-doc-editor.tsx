"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, FileText, Loader2, Save, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fieldControlClass } from "@/components/onboarding/fields";
import { isImageExt, isIndexable } from "@/lib/rag/corpus-formats";
import { cn } from "@/lib/utils";

type Props = {
  creating: boolean;
  /** Existing filename, or "" when creating. */
  name: string;
  initialText: string;
  /** "binary" = a rich file — PDF, Office doc, or image (indexed via File Search,
   *  not text-editable here). */
  mode: "text" | "binary";
  canWrite: boolean;
  hasGemini: boolean;
  /** Active retrieval backend — only File Search text-extracts PDFs/Office docs,
   *  so the "binary, can't preview" notice tells the honest truth per backend. */
  backend: "local" | "filesearch" | "none";
  /** For a PDF on the local backend: the unpdf-extracted text the twin actually
   *  searches. Shown read-only so the owner can SEE the extraction worked. Empty
   *  for non-PDFs, File Search (Gemini owns the extraction), or scanned PDFs. */
  extractedText?: string;
};

/**
 * Full-page Read/Update/Create surface for one corpus document. Edits a text
 * doc with a live markdown preview, creates a new note, or shows a non-editable
 * notice for a PDF. Saving (optionally) re-indexes so the twin's memory reflects
 * the change. Degrades to view-only when the corpus isn't writable here.
 */
export function CorpusDocEditor({ creating, name, initialText, mode, canWrite, hasGemini, backend, extractedText }: Props) {
  const router = useRouter();
  const t = useTranslations("adminKnowledge");
  const readOnly = !canWrite;

  const [filename, setFilename] = React.useState(creating ? "" : name);
  const [text, setText] = React.useState(initialText);
  const [reindex, setReindex] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const save = React.useCallback(async () => {
    const payloadName = creating ? filename.trim() : name;
    if (creating && !payloadName) {
      toast.error(t("docEditor.toast.nameRequired"));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/corpus/files", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: payloadName, text, create: creating }),
      });
      const data = (await res.json().catch(() => null)) as
        | { name?: string; message?: string; error?: string }
        | null;
      if (!res.ok) {
        toast.error(data?.message ?? data?.error ?? t("docEditor.toast.saveFailed"));
        return;
      }
      const savedName = data?.name ?? payloadName;

      let reindexed = false;
      if (reindex && hasGemini) {
        try {
          const r = await fetch("/api/corpus/provision", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
          reindexed = r.ok;
          if (!r.ok) toast.warning(t("docEditor.toast.reindexFailed"));
        } catch {
          toast.warning(t("docEditor.toast.reindexFailed"));
        }
      }

      toast.success(creating ? t("docEditor.toast.created", { name: savedName }) : t("docEditor.toast.saved", { name: savedName }), {
        description: reindexed
          ? t("docEditor.toast.reindexedDescription")
          : hasGemini
            ? t("docEditor.toast.reindexHintDescription")
            : undefined,
      });

      if (creating) {
        router.push("/admin/knowledge");
        router.refresh(); // invalidate the cached list/map so the new note appears
      } else {
        router.refresh();
      }
    } catch {
      toast.error(t("docEditor.toast.saveNetworkError"));
    } finally {
      setSaving(false);
    }
  }, [creating, filename, name, text, reindex, hasGemini, router, t]);

  const remove = React.useCallback(async () => {
    setDeleting(true);
    try {
      const res = await fetch("/api/corpus/files", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
      if (!res.ok) {
        toast.error(data?.message ?? data?.error ?? t("docEditor.toast.deleteFailed"));
        return;
      }
      toast.success(t("docEditor.toast.removed", { name }));
      router.push("/admin/knowledge");
      router.refresh(); // drop the deleted row from the cached list/map
    } catch {
      toast.error(t("docEditor.toast.deleteNetworkError"));
    } finally {
      setDeleting(false);
    }
  }, [name, router, t]);

  const title = creating ? t("docEditor.newNoteTitle") : name;

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/admin/knowledge"
            aria-label={t("docEditor.backToKnowledge")}
            className="text-muted-foreground hover:text-foreground hover:bg-accent inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors"
          >
            <ArrowLeft className="size-4" aria-hidden />
          </Link>
          <FileText className="text-muted-foreground hidden size-4 shrink-0 sm:block" aria-hidden />
          <h1 className="truncate font-mono text-lg font-medium">{title}</h1>
        </div>
        {!creating && canWrite ? (
          <>
            <Button
              type="button"
              variant={confirmDelete ? "destructive" : "outline"}
              size="sm"
              aria-label={confirmDelete ? t("docEditor.confirmDeleteAria", { name }) : t("docEditor.deleteAria", { name })}
              onClick={() => {
                if (confirmDelete) void remove();
                else {
                  setConfirmDelete(true);
                  setTimeout(() => setConfirmDelete(false), 4000);
                }
              }}
              disabled={deleting}
            >
              {deleting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="size-4" aria-hidden />
              )}
              {confirmDelete ? t("docEditor.confirmDelete") : t("docEditor.delete")}
            </Button>
            <span className="sr-only" role="status" aria-live="polite">
              {confirmDelete ? t("docEditor.confirmDeleteStatus") : ""}
            </span>
          </>
        ) : null}
      </div>

      {/* Body */}
      {mode === "binary" && extractedText ? (
        // A PDF on the local backend: show the unpdf-extracted text the twin
        // searches, read-only, so the owner can SEE the extraction worked.
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <p className="text-muted-foreground text-xs">{t("docEditor.binary.extractedNote")}</p>
          <div className="bg-muted/20 text-foreground/90 min-h-0 flex-1 overflow-auto rounded-xl border border-border p-4 text-sm leading-relaxed whitespace-pre-wrap">
            {extractedText}
          </div>
        </div>
      ) : mode === "binary" ? (
        <div className="bg-muted/20 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <FileText className="text-muted-foreground/60 size-8" aria-hidden />
          <p className="text-foreground mt-3 text-sm font-medium">
            {isImageExt(name) ? t("docEditor.binary.imageTitle") : t("docEditor.binary.binaryTitle")}
          </p>
          <p className="text-muted-foreground mt-1 max-w-md text-sm">
            {isImageExt(name)
              ? t("docEditor.binary.imageBody")
              : isIndexable(name, backend)
                ? t("docEditor.binary.binaryBody")
                : t("docEditor.binary.binaryBodyLocal")}{" "}
            {t("docEditor.binary.replaceHint")}
          </p>
        </div>
      ) : (
        <>
          {creating ? (
            <div className="space-y-1.5">
              <Label htmlFor="doc-name">{t("docEditor.fileNameLabel")}</Label>
              <Input
                id="doc-name"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                placeholder="notes.md"
                spellCheck={false}
                autoComplete="off"
                className="max-w-sm font-mono text-sm"
              />
              <p className="text-muted-foreground/80 text-xs">
                {t("docEditor.fileNameHint")}
              </p>
            </div>
          ) : null}

          <Tabs defaultValue="edit" className="flex flex-1 flex-col">
            <TabsList>
              <TabsTrigger value="edit">{readOnly ? t("docEditor.tabSource") : t("docEditor.tabEdit")}</TabsTrigger>
              <TabsTrigger value="preview">{t("docEditor.tabPreview")}</TabsTrigger>
            </TabsList>

            <TabsContent value="edit" className="flex flex-1 flex-col">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                readOnly={readOnly}
                spellCheck={false}
                aria-label={readOnly ? t("docEditor.textareaSourceAria") : t("docEditor.textareaContentAria")}
                placeholder={t("docEditor.textareaPlaceholder")}
                className={cn(
                  fieldControlClass,
                  "min-h-[50vh] flex-1 resize-none px-3.5 py-2.5 font-mono text-[13px] leading-relaxed",
                  readOnly && "bg-muted/40 cursor-default",
                )}
              />
            </TabsContent>

            <TabsContent value="preview" className="flex-1">
              <div className="min-h-[50vh] rounded-lg border border-border px-5 py-4">
                {text.trim() ? (
                  <DocMarkdown text={text} />
                ) : (
                  <p className="text-muted-foreground text-sm">{t("docEditor.nothingToPreview")}</p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}

      {/* Save bar */}
      {!readOnly && mode === "text" ? (
        <div className="bg-background sticky bottom-0 mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border py-4">
          <label className="text-muted-foreground flex items-center gap-2 text-xs">
            <Switch
              checked={reindex && hasGemini}
              onCheckedChange={setReindex}
              disabled={!hasGemini}
              aria-label={t("docEditor.reindexAfterSaving")}
            />
            {hasGemini ? t("docEditor.reindexAfterSaving") : t("docEditor.reindexNeedsKey")}
          </label>
          <Button type="button" onClick={() => void save()} disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
            {creating ? t("docEditor.createNote") : t("docEditor.save")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Markdown preview tuned to match the chat surface's prose. */
function DocMarkdown({ text }: { text: string }) {
  return (
    <div
      className={cn(
        "prose prose-sm text-foreground max-w-none",
        "[&>:last-child]:mb-0 [&>:first-child]:mt-0",
        "prose-headings:text-foreground prose-headings:font-semibold",
        "prose-h1:text-lg prose-h2:text-base prose-h3:text-sm",
        "prose-p:leading-7 prose-li:leading-7",
        "prose-strong:text-foreground prose-strong:font-semibold",
        "prose-code:bg-muted prose-code:rounded prose-code:px-1 prose-code:py-0.5 prose-code:text-[0.85em] prose-code:before:content-none prose-code:after:content-none",
        "prose-pre:bg-muted prose-pre:text-foreground prose-pre:border prose-pre:border-border/60",
        "prose-blockquote:border-primary prose-blockquote:text-muted-foreground prose-blockquote:not-italic",
        "prose-a:text-primary prose-a:underline-offset-2",
        "dark:prose-invert",
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}
