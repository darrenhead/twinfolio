"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link2, Loader2, Mic, Pencil, Plus, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type UploadAccept } from "@/lib/rag/corpus-formats";
import { uploadCorpusFiles, importCorpusUrl } from "@/lib/corpus/client";

/**
 * The corpus "Add" control, lifted into the Knowledge header (above the tabs).
 * Self-contained: upload files · import a URL · write a note. The data table's
 * drag-to-upload shares the same upload path (lib/corpus/client).
 */
export function CorpusAddMenu({ upload }: { upload: UploadAccept }) {
  const router = useRouter();
  const t = useTranslations("adminKnowledge");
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
            {t("addMenu.add")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          {/* Interview first — the highest-signal way to add knowledge: the twin
              draws the story out of you, rather than you hunting for a file. */}
          <DropdownMenuItem onSelect={() => router.push("/interview")}>
            <Mic className="size-4 shrink-0" aria-hidden />
            <span className="whitespace-nowrap">{t("addMenu.startInterview")}</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setTimeout(() => fileInputRef.current?.click(), 0)}>
            <Upload className="size-4 shrink-0" aria-hidden />
            <span className="whitespace-nowrap">{t("addMenu.uploadFiles")}</span>
            <span className="text-muted-foreground/70 ms-auto shrink-0 whitespace-nowrap text-[11px]">
              {upload.hint}
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setShowUrl(true)}>
            <Link2 className="size-4" aria-hidden />
            {t("addMenu.importFromUrl")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => router.push("/admin/knowledge/new")}>
            <Pencil className="size-4" aria-hidden />
            {t("addMenu.writeNote")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {showUrl ? (
        <div className="bg-popover absolute end-0 top-full z-30 mt-2 w-80 rounded-lg border border-border p-3 shadow-md">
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
                {t("addMenu.cancel")}
              </Button>
              <Button type="button" size="sm" onClick={() => void doImport()} disabled={busy || !url.trim()}>
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                {t("addMenu.fetchAndSave")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        accept={upload.accept}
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
