"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

import {
  formatOklch,
  normalizeToOklch,
  previewableColor,
  toHex,
  toOklchTriplet,
} from "@/lib/theme/color";
import { cn } from "@/lib/utils";

/**
 * Single-token color editor. Three editing surfaces, all wired to the same
 * value, native input + engine only (no extra color library):
 *
 *   1. Swatch — opens the OS's native color picker (HEX-based; we round-trip
 *      through culori back to OKLCH).
 *   2. OKLCH text input — accepts any CSS color, normalized on blur.
 *   3. Hex chip — informational, also editable.
 *
 * `onChange` only fires when the value is a valid color we can store.
 */
export function ColorPicker({
  token,
  value,
  onChange,
}: {
  token: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const t = useTranslations("themeStudio");
  const [draft, setDraft] = useState(value);
  const [hexDraft, setHexDraft] = useState(() => toHex(value) ?? "");
  const [lastSyncedValue, setLastSyncedValue] = useState(value);
  const nativeRef = useRef<HTMLInputElement | null>(null);

  // Sync local drafts when the value changes from outside (preset application,
  // import, generate). Comparing during render batches into a single pass.
  if (value !== lastSyncedValue) {
    setLastSyncedValue(value);
    setDraft(value);
    setHexDraft(toHex(value) ?? "");
  }

  const swatchBg = previewableColor(value);

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => nativeRef.current?.click()}
        className="size-9 shrink-0 rounded-md border border-border bg-clip-padding shadow-inner"
        style={{ backgroundColor: swatchBg }}
        aria-label={t("openColorPicker", { token })}
      />
      <input
        ref={nativeRef}
        type="color"
        className="sr-only"
        defaultValue={toHex(value) ?? "#000000"}
        onChange={(event) => {
          const trip = toOklchTriplet(event.target.value);
          if (trip) onChange(formatOklch(trip));
        }}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label
          htmlFor={`token-${token}`}
          className="text-[11px] font-medium uppercase tracking-wide text-foreground/80"
        >
          {token}
        </label>
        <input
          id={`token-${token}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            const normalized = normalizeToOklch(draft);
            if (normalized) onChange(normalized);
            else setDraft(value);
          }}
          spellCheck={false}
          className={cn(
            "h-7 w-full rounded-md border border-input bg-background px-2 font-mono text-[11px] text-foreground focus:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30",
          )}
        />
        <input
          value={hexDraft}
          onChange={(event) => setHexDraft(event.target.value)}
          onBlur={() => {
            const trip = toOklchTriplet(hexDraft);
            if (trip) onChange(formatOklch(trip));
            else setHexDraft(toHex(value) ?? "");
          }}
          spellCheck={false}
          className="h-6 w-full rounded-md border border-input bg-background px-2 font-mono text-[10px] text-muted-foreground focus:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        />
      </div>
    </div>
  );
}
