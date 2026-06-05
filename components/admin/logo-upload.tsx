"use client";

import * as React from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { fileToAvatarDataUrl } from "@/components/onboarding/avatar-upload";

/**
 * Logo field — a rectangular dropzone (click or drag & drop). Reuses the avatar
 * downscaler so the logo lives inline on `site.logo` as a small data URL (the
 * template's zero-infra ethos — no upload server). A set logo replaces the
 * site-name wordmark in the header/sidebar.
 */
export function LogoUpload({
  value,
  onChange,
}: {
  value: string;
  onChange: (dataUrl: string) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const handleFile = React.useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error("Please choose an image file.");
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        toast.error("That image is too large (max 8MB).");
        return;
      }
      setBusy(true);
      try {
        onChange(await fileToAvatarDataUrl(file));
      } catch {
        toast.error("Couldn't read that image — try another.");
      } finally {
        setBusy(false);
      }
    },
    [onChange],
  );

  return (
    <div className="flex items-center gap-5">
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
        aria-label="Upload a logo"
        className={cn(
          "group focus-visible:ring-ring/30 relative flex h-16 w-32 items-center justify-center overflow-hidden rounded-lg p-2 outline-none transition-colors focus-visible:ring-3",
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
          <Loader2 className="size-5 animate-spin" aria-hidden />
        ) : (
          <ImagePlus className="size-5" aria-hidden />
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">
          PNG or SVG with a transparent background works best. When set, it replaces your site
          name in the header.
        </p>
        {value ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            <X className="size-4" /> Remove logo
          </Button>
        ) : null}
      </div>
    </div>
  );
}
