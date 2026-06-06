"use client";

import * as React from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/** Initials from a name: "Darren Head" → "DH", "Madonna" → "M". */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Downscale an image file to a ≤256px square-ish data URL via canvas. Keeps the
 * avatar tiny enough to live in twinfolio.json (no upload endpoint, no DB), and
 * works identically in dev and on serverless — the template's zero-infra ethos.
 */
export function fileToAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode failed"));
      img.onload = () => {
        const max = 256;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("no canvas"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/webp", 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Downscale a SCREENSHOT to a ≤768px webp data URL — bigger than the avatar cap
 * so UI/text detail survives for the Theme Studio's vision palette/mood
 * extraction, while keeping the upload payload to tens of KB. Same FileReader →
 * canvas → webp plumbing as {@link fileToAvatarDataUrl}.
 */
export function fileToScreenshotDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode failed"));
      img.onload = () => {
        const max = 768;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("no canvas"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/webp", 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Avatar field — a circular dropzone showing the owner's initials until they
 * upload a photo (click to pick, or drag & drop). The image is stored inline on
 * `persona.avatar` as a small data URL.
 */
export function AvatarUpload({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string;
  onChange: (dataUrl: string) => void;
}) {
  const t = useTranslations("onboarding");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const monogram = initialsOf(name);

  const handleFile = React.useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error(t("avatarUpload.errorNotImage"));
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        toast.error(t("avatarUpload.errorTooLarge"));
        return;
      }
      setBusy(true);
      try {
        onChange(await fileToAvatarDataUrl(file));
      } catch {
        toast.error(t("avatarUpload.errorReadFailed"));
      } finally {
        setBusy(false);
      }
    },
    [onChange, t],
  );

  return (
    <div className="flex items-center gap-4">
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
        aria-label={t("avatarUpload.uploadAriaLabel")}
        className={cn(
          "group focus-visible:ring-ring/30 relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full text-base font-semibold outline-none transition-colors focus-visible:ring-3",
          value
            ? "ring-border/60 ring-1"
            : dragging
              ? "border-primary bg-primary/5 text-primary border-2 border-dashed"
              : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground border-2 border-dashed",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="size-full object-cover" />
        ) : busy ? (
          <Loader2 className="size-5 animate-spin" aria-hidden />
        ) : (
          <span>{monogram}</span>
        )}
        {!value && !busy ? (
          <span className="bg-background text-muted-foreground ring-border absolute right-0 bottom-0 flex size-5 items-center justify-center rounded-full ring-1">
            <Camera className="size-3" aria-hidden />
          </span>
        ) : null}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <div className="space-y-0.5">
        <p className="text-sm font-medium">{t("avatarUpload.label")}</p>
        <p className="text-xs text-muted-foreground">
          {t("avatarUpload.hint")}
        </p>
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-muted-foreground hover:text-foreground text-xs font-medium underline-offset-4 hover:underline"
          >
            {t("avatarUpload.remove")}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default AvatarUpload;
