"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { fileToAvatarDataUrl } from "@/components/onboarding/avatar-upload";

/**
 * Project icon field — a small square dropzone (click or drag & drop) mounted
 * per project row in the Projects editor. Mirrors LogoUpload: it reuses the
 * avatar downscaler so the icon lives inline on `project.iconPath` as a tiny
 * data URL (the template's zero-infra ethos — no upload server). The public
 * project card + detail hero render it as a plain `<img src={iconPath}>`, so a
 * data URL works identically in dev and on serverless; absent, an initials chip
 * is shown instead.
 */
export function ProjectIconUpload({
  value,
  onChange,
}: {
  /** Current icon — a data URL (or empty when none). */
  value: string | undefined;
  /** Stores the new icon as a data URL, or "" when removed. */
  onChange: (path: string) => void;
}) {
  const t = useTranslations("adminKnowledge");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const handleFile = React.useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error(t("projectIcon.toast.notImage"));
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        toast.error(t("projectIcon.toast.tooLarge"));
        return;
      }
      setBusy(true);
      try {
        onChange(await fileToAvatarDataUrl(file));
      } catch {
        toast.error(t("projectIcon.toast.readFailed"));
      } finally {
        setBusy(false);
      }
    },
    [onChange, t],
  );

  return (
    <div className="flex items-center gap-3">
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
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        aria-label={t("projectIcon.uploadAria")}
        className={cn(
          "group focus-visible:ring-ring/30 relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg p-1 outline-none transition-colors focus-visible:ring-3",
          value
            ? "border-border bg-background border"
            : dragging
              ? "border-primary bg-primary/5 text-primary border-2 border-dashed"
              : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground border-2 border-dashed",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="max-h-full max-w-full object-contain" />
        ) : busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <ImagePlus className="size-4" aria-hidden />
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      {value ? (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
          <X className="size-4" /> {t("projectIcon.remove")}
        </Button>
      ) : (
        <p className="text-muted-foreground text-xs">{t("projectIcon.hint")}</p>
      )}
    </div>
  );
}
