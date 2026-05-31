"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { TwinfolioConfig } from "@/lib/config/schema";
import { cn } from "@/lib/utils";

export type SaveState = "idle" | "loading" | "saving" | "saved" | "error";

/**
 * Shared client hook for the section editors: loads /api/config on mount and
 * PUTs the full config on save, tracking a tiny state machine for the UI.
 */
export function useConfigEditor() {
  const router = useRouter();
  const [config, setConfig] = useState<TwinfolioConfig | null>(null);
  const [storeLabel, setStoreLabel] = useState<string>("");
  const [state, setState] = useState<SaveState>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/config", { cache: "no-store" });
        if (!res.ok) throw new Error(res.status === 401 ? "Admin locked." : `Load failed (${res.status})`);
        const json = (await res.json()) as { config: TwinfolioConfig; store: string };
        if (!alive) return;
        setConfig(json.config);
        setStoreLabel(json.store ?? "");
        setState("idle");
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Load failed");
        setState("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  /** Save the given config (or the current one). Resolves true on success. */
  const save = useCallback(
    async (next?: TwinfolioConfig): Promise<boolean> => {
      const body = next ?? config;
      if (!body) return false;
      setState("saving");
      setError(null);
      try {
        const res = await fetch("/api/config", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error ?? `Save failed (${res.status})`);
        }
        setConfig(body);
        setState("saved");
        // Invalidate the Router Cache so the public site (server-rendered from
        // `config`) reflects the change immediately on the next navigation.
        router.refresh();
        setTimeout(() => setState((s) => (s === "saved" ? "idle" : s)), 2500);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Save failed");
        setState("error");
        return false;
      }
    },
    [config, router],
  );

  return { config, setConfig, storeLabel, state, error, save };
}

/** Page header used across every section. */
export function SectionHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
    </header>
  );
}

/** Save button that reflects the editor state machine. */
export function SaveBar({
  state,
  error,
  onSave,
  disabled,
}: {
  state: SaveState;
  error: string | null;
  onSave: () => void;
  disabled?: boolean;
}) {
  const label =
    state === "saving" ? "Saving…" : state === "saved" ? "Saved ✓" : state === "error" ? "Retry save" : "Save changes";
  return (
    <div className="sticky bottom-0 mt-6 flex items-center justify-between gap-3 border-t border-border bg-background/95 py-4 backdrop-blur">
      <div className="text-sm">
        {state === "error" && error ? (
          <span className="text-destructive">{error}</span>
        ) : state === "saved" ? (
          <span className="text-muted-foreground">Saved — your site reflects it now.</span>
        ) : (
          <span className="text-muted-foreground">Edits persist to your config store.</span>
        )}
      </div>
      <button
        type="button"
        onClick={onSave}
        disabled={disabled || state === "saving" || state === "loading"}
        className={cn(
          "inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50",
          state === "saved" && "bg-green-600 hover:bg-green-600",
        )}
      >
        {label}
      </button>
    </div>
  );
}

/** Centered loading / error placeholder while the editor boots. */
export function EditorStatus({ state, error }: { state: SaveState; error: string | null }) {
  if (state === "loading") {
    return <p className="text-sm text-muted-foreground">Loading config…</p>;
  }
  if (state === "error" && error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }
  return null;
}
