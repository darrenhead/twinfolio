"use client";

import * as React from "react";
import { Check, Eye, EyeOff, KeyRound, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { fieldControlClass } from "@/components/onboarding/fields";
import { cn } from "@/lib/utils";

/** Realistic key-prefix hints — read as intentional, not "strange". */
const PLACEHOLDER: Record<Provider, string> = {
  openrouter: "sk-or-v1-…",
  gemini: "AIza…",
};

type Provider = "openrouter" | "gemini";

type TestState =
  | { kind: "idle" }
  | { kind: "testing" }
  | { kind: "valid" }
  | { kind: "error"; message: string };

type KeyFieldProps = {
  provider: Provider;
  label: string;
  hint?: string;
  /** Whether a key is already configured server-side. */
  present: boolean;
  /** Called after a successful save so the parent can refresh server flags. */
  onSaved?: () => void;
  /** Called after a successful disconnect. Falls back to `onSaved` when absent
   *  (legacy parents that just refresh) — but parents that latch an optimistic
   *  "saved" flag MUST pass this, or the row keeps claiming Connected. */
  onRemoved?: () => void;
};

type TestResponse = { ok?: boolean; error?: string };
type SaveResponse = { ok?: boolean; error?: string; note?: string };

/**
 * Reusable "enter → test → save" control for a provider API key.
 *
 * Test validates the key live (POST /api/keys/test) without saving it. Save
 * writes it to `.env.local` in dev (POST /api/keys); in production the route
 * refuses and we surface that instruction inline. Keys are never echoed back
 * from the server — the field starts empty even when `present` is true.
 */
export function KeyField({ provider, label, hint, present, onSaved, onRemoved }: KeyFieldProps) {
  const t = useTranslations("onboarding");
  const [value, setValue] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [test, setTest] = React.useState<TestState>({ kind: "idle" });
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  // A connected key collapses to a "set" row; "Replace" opens the editor.
  const [replacing, setReplacing] = React.useState(false);

  const trimmed = value.trim();
  const hasValue = trimmed.length > 0;
  const editing = !present || replacing;

  // Any edit invalidates a prior test/save result.
  function handleChange(next: string) {
    setValue(next);
    if (test.kind !== "idle") setTest({ kind: "idle" });
    if (saveError) setSaveError(null);
  }

  function cancelReplace() {
    setReplacing(false);
    setValue("");
    setTest({ kind: "idle" });
    setSaveError(null);
  }

  async function handleTest() {
    if (!hasValue || test.kind === "testing") return;
    setTest({ kind: "testing" });
    try {
      const res = await fetch("/api/keys/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, key: trimmed }),
      });
      const json = (await res.json()) as TestResponse;
      if (json.ok) {
        setTest({ kind: "valid" });
      } else {
        setTest({ kind: "error", message: json.error || t("keyField.validationFailed") });
      }
    } catch {
      setTest({ kind: "error", message: t("keyField.validatorUnreachable") });
    }
  }

  async function handleSave() {
    if (!hasValue || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [provider]: trimmed }),
      });
      const json = (await res.json()) as SaveResponse;
      if (res.ok && json.ok) {
        toast(json.note || t("keyField.saved", { label }));
        setValue("");
        setTest({ kind: "idle" });
        setReplacing(false);
        onSaved?.();
      } else {
        // Includes the production-refusal message — surfaced inline.
        setSaveError(json.error || t("keyField.saveFailed"));
      }
    } catch {
      setSaveError(t("keyField.serverUnreachable"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    if (removing) return;
    setRemoving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const json = (await res.json().catch(() => ({}))) as { note?: string; error?: string };
      if (res.ok) {
        toast(json.note || t("keyField.removed", { label }));
        // Reset any in-progress replace edit so the row drops cleanly back to
        // the empty editor once the parent flips `present` off.
        setReplacing(false);
        setValue("");
        setTest({ kind: "idle" });
        (onRemoved ?? onSaved)?.();
      } else {
        setSaveError(json.error || t("keyField.removeFailed"));
      }
    } catch {
      setSaveError(t("keyField.serverUnreachable"));
    } finally {
      setRemoving(false);
    }
  }

  const inputId = `key-${provider}`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={inputId}>
          {label}
          {hint ? <span className="ms-1 font-normal text-muted-foreground">· {hint}</span> : null}
        </Label>
        {present ? (
          <span className="flex items-center gap-2.5">
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="size-3.5" aria-hidden />
              {t("keyField.connected")}
            </span>
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={removing}
              className="text-muted-foreground hover:text-destructive text-xs font-medium underline-offset-4 transition-colors hover:underline disabled:opacity-50"
            >
              {removing ? t("keyField.removing") : t("keyField.disconnect")}
            </button>
          </span>
        ) : null}
      </div>

      {editing ? (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <input
                id={inputId}
                type={show ? "text" : "password"}
                value={value}
                onChange={(e) => handleChange(e.target.value)}
                placeholder={present ? t("keyField.replacePlaceholder") : PLACEHOLDER[provider]}
                autoComplete="off"
                spellCheck={false}
                autoFocus={replacing}
                className={cn(fieldControlClass, "h-11 ps-3.5 pe-10 font-mono text-xs")}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute end-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label={show ? t("keyField.hideKey") : t("keyField.showKey")}
              >
                {show ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {replacing ? (
                <Button type="button" variant="ghost" onClick={cancelReplace}>
                  {t("keyField.cancel")}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={handleTest}
                disabled={!hasValue || test.kind === "testing"}
              >
                {test.kind === "testing" ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden />
                    {t("keyField.testing")}
                  </>
                ) : (
                  t("keyField.test")
                )}
              </Button>
              <Button type="button" onClick={handleSave} disabled={!hasValue || saving}>
                {saving ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden />
                    {t("keyField.saving")}
                  </>
                ) : (
                  t("keyField.save")
                )}
              </Button>
            </div>
          </div>

          {/* Test result */}
          {test.kind === "valid" ? (
            <p className="text-primary flex items-center gap-1.5 text-xs font-medium">
              <Check className="size-3.5" aria-hidden />
              {t("keyField.valid")}
            </p>
          ) : null}
          {test.kind === "error" ? (
            <p className="text-destructive flex items-center gap-1.5 text-xs font-medium">
              <X className="size-3.5" aria-hidden />
              {test.message}
            </p>
          ) : null}
        </>
      ) : (
        // Connected + not replacing — a clear "key is set" row, no empty input.
        <div
          className={cn(
            fieldControlClass,
            "flex h-11 items-center justify-between gap-3 ps-3.5 pe-2",
          )}
        >
          <span className="text-muted-foreground flex items-center gap-2">
            <KeyRound className="size-4 shrink-0" aria-hidden />
            <span className="font-mono text-base leading-none tracking-[0.25em] select-none">
              ••••••••
            </span>
            <span className="sr-only">{t("keyField.keySaved")}</span>
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => setReplacing(true)}>
            {t("keyField.replace")}
          </Button>
        </div>
      )}

      {/* Save / disconnect error (e.g. production refusal) — shown in either mode */}
      {saveError ? <p className="text-destructive text-xs">{saveError}</p> : null}
    </div>
  );
}

export default KeyField;
