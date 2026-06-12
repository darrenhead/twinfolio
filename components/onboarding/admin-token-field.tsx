"use client";

import * as React from "react";
import { Check, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { fieldControlClass } from "@/components/onboarding/fields";
import { cn } from "@/lib/utils";

type AdminTokenFieldProps = {
  /** Whether an admin password is already configured server-side. */
  present: boolean;
  /** Called after a successful save (`true`) or remove (`false`) so the parent
   *  can flip its flag the right way. */
  onSaved?: (present: boolean) => void;
};

type SaveResponse = { ok?: boolean; error?: string; note?: string };

/**
 * "Enter → save" control for the admin password (ADMIN_TOKEN) — the secret that
 * gates the deployed /admin so it isn't open to everyone. Simpler than
 * {@link KeyField}: no "Test" button and no live validation, since ADMIN_TOKEN
 * is a password the owner chooses, not a provider key to verify.
 *
 * Save writes it to `.env.local` in dev (POST /api/keys); in production the
 * route refuses and we surface the "set it in host env vars" instruction inline.
 * The password is never echoed back from the server — the field starts empty
 * even when `present` is true.
 */
export function AdminTokenField({ present, onSaved }: AdminTokenFieldProps) {
  const t = useTranslations("onboarding");
  const [value, setValue] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  // A set password collapses to a "set" row; "Replace" reopens the editor.
  const [replacing, setReplacing] = React.useState(false);

  const trimmed = value.trim();
  const hasValue = trimmed.length > 0;
  const editing = !present || replacing;

  function handleChange(next: string) {
    setValue(next);
    if (error) setError(null);
  }

  function cancelReplace() {
    setReplacing(false);
    setValue("");
    setError(null);
  }

  async function handleSave() {
    if (!hasValue || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ admin: trimmed }),
      });
      const json = (await res.json()) as SaveResponse;
      if (res.ok && json.ok) {
        toast(t("golive.admin.saved"));
        setValue("");
        setReplacing(false);
        onSaved?.(true);
      } else {
        // Includes the production-refusal message — surfaced inline.
        setError(json.error || t("keyField.saveFailed"));
      }
    } catch {
      setError(t("keyField.serverUnreachable"));
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (removing) return;
    setRemoving(true);
    setError(null);
    try {
      const res = await fetch("/api/keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "admin" }),
      });
      const json = (await res.json().catch(() => ({}))) as { note?: string; error?: string };
      if (res.ok) {
        toast(json.note || t("keyField.removeFailed"));
        onSaved?.(false);
      } else {
        setError(json.error || t("keyField.removeFailed"));
      }
    } catch {
      setError(t("keyField.serverUnreachable"));
    } finally {
      setRemoving(false);
    }
  }

  const inputId = "admin-token";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={inputId}>{t("golive.admin.label")}</Label>
        {present ? (
          <span className="flex items-center gap-2.5">
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="size-3.5" aria-hidden />
              {t("golive.admin.saved")}
            </span>
            <button
              type="button"
              onClick={handleRemove}
              disabled={removing}
              className="text-muted-foreground hover:text-destructive text-xs font-medium underline-offset-4 transition-colors hover:underline disabled:opacity-50"
            >
              {removing ? t("golive.admin.removing") : t("golive.admin.remove")}
            </button>
          </span>
        ) : null}
      </div>

      {editing ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <input
              id={inputId}
              type={show ? "text" : "password"}
              value={value}
              onChange={(e) => handleChange(e.target.value)}
              placeholder={t("golive.admin.placeholder")}
              autoComplete="new-password"
              spellCheck={false}
              autoFocus={replacing}
              className={cn(fieldControlClass, "h-11 ps-3.5 pe-10 text-sm")}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute end-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={show ? t("golive.admin.hideLabel") : t("golive.admin.showLabel")}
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
            <Button type="button" onClick={handleSave} disabled={!hasValue || saving}>
              {saving ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden />
                  {t("golive.admin.saving")}
                </>
              ) : (
                t("golive.admin.save")
              )}
            </Button>
          </div>
        </div>
      ) : (
        // Set + not replacing — a clear "password is set" row, no empty input.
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
            <span className="sr-only">{t("golive.admin.saved")}</span>
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => setReplacing(true)}>
            {t("keyField.replace")}
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">{t("golive.admin.note")}</p>

      {/* Save / remove error (e.g. production refusal) — shown in either mode */}
      {error ? <p className="text-destructive text-xs">{error}</p> : null}
    </div>
  );
}

export default AdminTokenField;
