"use client";

import * as React from "react";
import { applyThemeToElement } from "@/lib/theme/apply-theme";
import type { ThemeMode, ThemePayload } from "@/lib/theme/schema";

export interface PreviewFrameProps {
  payload: ThemePayload;
  mode: ThemeMode;
  className?: string;
}

/**
 * A scoped preview surface. The theme is applied as INLINE CSS variables on
 * the wrapper element (and a `.dark` class when previewing dark mode), so the
 * sample chrome below repaints live as the user edits — without touching the
 * studio's own theme. Renders representative components (buttons, a card,
 * badges, an input, text) that exercise most of the 32 tokens.
 */
export function PreviewFrame({ payload, mode, className }: PreviewFrameProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (ref.current) applyThemeToElement(ref.current, payload, mode);
  }, [payload, mode]);

  return (
    <div
      ref={ref}
      data-theme-preview
      className={`rounded-xl border border-border bg-background p-5 text-foreground transition-colors ${className ?? ""}`}
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">Live preview</h3>
          <p className="text-sm text-muted-foreground">
            {mode === "dark" ? "Dark" : "Light"} mode · sample chrome
          </p>
        </div>
        <div className="flex gap-1.5">
          <span className="inline-flex items-center rounded-md border border-transparent bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
            Primary
          </span>
          <span className="inline-flex items-center rounded-md border border-transparent bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
            Secondary
          </span>
          <span className="inline-flex items-center rounded-md border border-border px-2.5 py-0.5 text-xs font-medium text-foreground">
            Outline
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow transition-colors hover:opacity-90"
          style={{ borderRadius: "var(--radius)", boxShadow: "var(--shadow)" }}
        >
          Get in touch
        </button>
        <button
          type="button"
          className="inline-flex h-9 items-center justify-center rounded-md bg-secondary px-4 text-sm font-medium text-secondary-foreground transition-colors hover:opacity-90"
          style={{ borderRadius: "var(--radius)" }}
        >
          View projects
        </button>
        <button
          type="button"
          className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          style={{ borderRadius: "var(--radius)" }}
        >
          Outline
        </button>
        <button
          type="button"
          className="inline-flex h-9 items-center justify-center rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground transition-colors hover:opacity-90"
          style={{ borderRadius: "var(--radius)" }}
        >
          Delete
        </button>
      </div>

      <div
        className="mt-4 rounded-xl border border-border bg-card p-4 text-card-foreground"
        style={{ borderRadius: "var(--radius)", boxShadow: "var(--shadow-md)" }}
      >
        <p className="font-medium">Card surface</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Muted helper text — the most common contrast failure. The accent
          chip and chart swatches below round out the palette.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
            Accent
          </span>
          <div className="flex gap-1">
            {(["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const).map((c) => (
              <span
                key={c}
                className="h-5 w-5 rounded-full border border-border"
                style={{ background: `var(--${c})` }}
                title={c}
              />
            ))}
          </div>
        </div>
        <input
          type="text"
          placeholder="Type a question…"
          className="mt-3 flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none"
          style={{ borderRadius: "var(--radius)" }}
        />
      </div>

      <div
        className="mt-4 flex items-center gap-3 rounded-xl border border-sidebar-border bg-sidebar p-3 text-sidebar-foreground"
        style={{ borderRadius: "var(--radius)" }}
      >
        <span
          className="rounded-md bg-sidebar-primary px-2.5 py-1 text-xs font-medium text-sidebar-primary-foreground"
          style={{ borderRadius: "calc(var(--radius) - 2px)" }}
        >
          Home
        </span>
        <span
          className="rounded-md bg-sidebar-accent px-2.5 py-1 text-xs font-medium text-sidebar-accent-foreground"
          style={{ borderRadius: "calc(var(--radius) - 2px)" }}
        >
          Projects
        </span>
        <span className="text-xs text-sidebar-foreground/70">Sidebar</span>
      </div>
    </div>
  );
}
