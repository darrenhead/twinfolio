"use client";

import { useMemo } from "react";

import { useThemeStudio } from "@/components/theme-studio/theme-context";
import { toHex } from "@/lib/theme/color";
import { COLOR_TOKEN_GROUPS, type ColorToken } from "@/lib/theme/schema";

/**
 * "Color palette" preview block. Shows every color token in the active mode
 * with its OKLCH value and a HEX approximation, grouped the same way as the
 * editor panel.
 */
export function PaletteBlock() {
  const { payload, mode } = useThemeStudio();
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-6">
      <div>
        <h2 className="text-xl font-semibold">Color palette</h2>
        <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>
          {mode === "light" ? "Light" : "Dark"} mode tokens. Edit any swatch in
          the Colors tab to change it.
        </p>
      </div>

      {COLOR_TOKEN_GROUPS.map((group) => (
        <PaletteGroup
          key={group.label}
          label={group.label}
          tokens={group.tokens}
          values={payload[mode]}
        />
      ))}
    </div>
  );
}

function PaletteGroup({
  label,
  tokens,
  values,
}: {
  label: string;
  tokens: ReadonlyArray<ColorToken>;
  values: Record<string, string>;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h3
        className="text-xs font-semibold uppercase tracking-wide"
        style={{ color: "var(--muted-foreground)" }}
      >
        {label}
      </h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {tokens.map((token) => (
          <Swatch key={token} token={token} value={values[token] ?? ""} />
        ))}
      </div>
    </section>
  );
}

function Swatch({ token, value }: { token: ColorToken; value: string }) {
  const hex = useMemo(() => toHex(value), [value]);
  return (
    <div
      className="flex items-center gap-3 rounded-[calc(var(--radius)*0.8)] border p-2"
      style={{ borderColor: "var(--border)" }}
    >
      <div
        className="size-12 shrink-0 rounded-[calc(var(--radius)*0.6)] border"
        style={{ backgroundColor: value, borderColor: "var(--border)" }}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[11px] font-medium uppercase tracking-wide">
          {token}
        </span>
        <span
          className="truncate font-mono text-[10px]"
          style={{ color: "var(--muted-foreground)" }}
          title={value}
        >
          {value}
        </span>
        <span
          className="truncate font-mono text-[10px]"
          style={{ color: "var(--muted-foreground)" }}
        >
          {hex ?? "—"}
        </span>
      </div>
    </div>
  );
}
