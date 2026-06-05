"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Link2, Loader2, Pencil, Plus, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { uploadCorpusFiles, importCorpusUrl } from "@/lib/corpus/client";

/**
 * The corpus "Add" control, lifted into the Knowledge header (above the tabs).
 * Self-contained: upload files · import a URL · write a note. The data table's
 * drag-to-upload shares the same upload path (lib/corpus/client).
 */
export function CorpusAddMenu({ allowPdf }: { allowPdf: boolean }) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [showUrl, setShowUrl] = React.useState(false);
  const [url, setUrl] = React.useState("");

  const doUpload = React.useCallback(
    async (list: FileList | null) => {
      setBusy(true);
      const ok = await uploadCorpusFiles(list);
      setBusy(false);
      if (ok) router.refresh();
    },
    [router],
  );

  const doImport = React.useCallback(async () => {
    setBusy(true);
    const ok = await importCorpusUrl(url);
    setBusy(false);
    if (ok) {
      setUrl("");
      setShowUrl(false);
      router.refresh();
    }
  }, [url, router]);

  return (
    <div className="relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" size="sm" disabled={busy}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            Add
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => setTimeout(() => fileInputRef.current?.click(), 0)}>
            <Upload className="size-4" aria-hidden />
            Upload files
            <span className="text-muted-foreground/70 ml-auto text-[11px]">
              {allowPdf ? ".md .txt .pdf" : ".md .txt"}
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setShowUrl(true)}>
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

      {showUrl ? (
        <div className="bg-popover absolute right-0 top-full z-30 mt-2 w-80 rounded-lg border border-border p-3 shadow-md">
          <div className="flex flex-col gap-2">
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void doImport();
              }}
              placeholder="https://example.com/article"
              inputMode="url"
              autoFocus
              className="h-9"
            />
            <div className="flex items-center justify-end gap-2">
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
              <Button type="button" size="sm" onClick={() => void doImport()} disabled={busy || !url.trim()}>
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Fetch &amp; save
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        accept={allowPdf ? ".md,.mdx,.txt,.pdf" : ".md,.mdx,.txt"}
        multiple
        className="hidden"
        onChange={(e) => {
          void doUpload(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
