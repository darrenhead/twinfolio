"use client";

import * as React from "react";
import { toast } from "sonner";
import { FilePlus2, FileText, Loader2, Save } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { fieldControlClass } from "@/components/onboarding/fields";
import { cn } from "@/lib/utils";

/** null = closed · "__new__" = create-from-scratch · else the filename to edit. */
export const NEW_FILE = "__new__";

type CorpusEditorProps = {
  target: string | null;
  onClose: () => void;
  onSaved: () => void;
  hasGemini: boolean;
  /** When false the corpus is read-only here — view only, no save/create. */
  canWrite: boolean;
};

/**
 * Read + Update + Create surface for a single corpus file. Opens in a right-side
 * Sheet: editing loads the file's text via GET; creating starts blank with a
 * name field. Saving PUTs the text and (optionally) re-indexes so the twin's
 * memory reflects the change immediately. PDFs are shown as non-editable.
 */
export function CorpusEditor({
  target,
  onClose,
  onSaved,
  hasGemini,
  canWrite,
}: CorpusEditorProps) {
  const creating = target === NEW_FILE;
  const open = target !== null;
  const readOnly = !canWrite;

  const [name, setName] = React.useState("");
  const [text, setText] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [editable, setEditable] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [reindex, setReindex] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  // Reset the form the moment the target changes — React's "adjust state during
  // render" pattern (https://react.dev/learn/you-might-not-need-an-effect), which
  // avoids the setState-in-effect cascade. The effect below only does the fetch.
  const [prevTarget, setPrevTarget] = React.useState(target);
  if (target !== prevTarget) {
    setPrevTarget(target);
    const editing = target !== null && target !== NEW_FILE;
    setName(editing ? target : "");
    setText("");
    setEditable(true);
    setLoadError(null);
    setLoading(editing);
  }

  // Load the file's text for edit targets. setState lives only in the async
  // continuation (not synchronously in the effect body), so no cascade.
  React.useEffect(() => {
    if (target === null || target === NEW_FILE) return;
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/corpus/files?name=${encodeURIComponent(target)}`, {
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as
          | { text?: string; editable?: boolean; message?: string; error?: string }
          | null;
        if (!alive) return;
        if (!res.ok) {
          setLoadError(data?.message ?? data?.error ?? "Couldn't load the file.");
          setLoading(false);
          return;
        }
        setEditable(data?.editable !== false);
        setText(typeof data?.text === "string" ? data.text : "");
        setLoading(false);
      } catch {
        if (alive) {
          setLoadError("Network error — couldn't load the file.");
          setLoading(false);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [target]);

  const save = React.useCallback(async () => {
    const payloadName = creating ? name.trim() : (target ?? "");
    if (creating && !payloadName) {
      toast.error("Give the file a name (e.g. notes.md).");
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
        toast.error(data?.message ?? data?.error ?? "Couldn't save.");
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
          if (!r.ok) {
            const rd = (await r.json().catch(() => null)) as { message?: string } | null;
            toast.warning(rd?.message ?? "Saved, but re-indexing failed — try Re-index below.");
          }
        } catch {
          toast.warning("Saved, but re-indexing failed — try Re-index below.");
        }
      }

      toast.success(creating ? `Created ${savedName}` : `Saved ${savedName}`, {
        description: reindexed
          ? "Re-indexed into your twin's memory."
          : hasGemini
            ? "Re-index to update your twin's memory."
            : undefined,
      });
      onSaved();
      onClose();
    } catch {
      toast.error("Network error — couldn't save.");
    } finally {
      setSaving(false);
    }
  }, [creating, name, target, text, reindex, hasGemini, onSaved, onClose]);

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="border-border border-b">
          <SheetTitle className="flex items-center gap-2">
            {creating ? (
              <FilePlus2 className="text-muted-foreground size-4" aria-hidden />
            ) : (
              <FileText className="text-muted-foreground size-4" aria-hidden />
            )}
            {creating ? "New corpus file" : name || "Corpus file"}
          </SheetTitle>
          <SheetDescription>
            {readOnly
              ? "Viewing — this corpus is read-only here. Add Vercel Blob (or edit content/ in the repo) to make changes."
              : creating
                ? "Write a markdown note your twin can draw on — facts, stories, projects, opinions."
                : "Edit the source your twin retrieves from. Save, then re-index to apply."}
          </SheetDescription>
        </SheetHeader>

        {creating ? (
          <div className="space-y-1.5 px-6 pt-4">
            <Label htmlFor="corpus-new-name">File name</Label>
            <Input
              id="corpus-new-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="notes.md"
              spellCheck={false}
              autoComplete="off"
              className="font-mono text-sm"
            />
            <p className="text-muted-foreground/80 text-xs">
              .md, .mdx, or .txt — defaults to .md if you omit the extension.
            </p>
          </div>
        ) : null}

        <div className="min-h-0 flex-1 px-6 pt-4 pb-2">
          {loading ? (
            <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Loading…
            </div>
          ) : loadError ? (
            <div className="text-destructive flex h-full items-center justify-center px-4 text-center text-sm">
              {loadError}
            </div>
          ) : !editable ? (
            <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-sm">
              <FileText className="size-6 opacity-60" aria-hidden />
              <p>
                This is a PDF — indexed via File Search, but it can&rsquo;t be previewed or edited as
                text here. Delete and re-upload to replace it.
              </p>
            </div>
          ) : (
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              readOnly={readOnly}
              spellCheck={false}
              placeholder={"# Title\n\nWrite in markdown…"}
              className={cn(
                fieldControlClass,
                "h-full resize-none px-3.5 py-2.5 font-mono text-[13px] leading-relaxed",
                readOnly && "bg-muted/40 cursor-default",
              )}
            />
          )}
        </div>

        <SheetFooter className="border-border flex-row items-center justify-between border-t">
          {!readOnly && editable && !loadError ? (
            <label className="text-muted-foreground flex items-center gap-2 text-xs">
              <Switch
                checked={reindex && hasGemini}
                onCheckedChange={setReindex}
                disabled={!hasGemini}
                aria-label="Re-index after saving"
              />
              {hasGemini ? "Re-index after saving" : "Add a Gemini key to re-index"}
            </label>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              {readOnly ? "Close" : "Cancel"}
            </Button>
            {!readOnly && editable && !loadError ? (
              <Button type="button" onClick={() => void save()} disabled={saving || loading}>
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save className="size-4" aria-hidden />
                    {creating ? "Create file" : "Save"}
                  </>
                )}
              </Button>
            ) : null}
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
