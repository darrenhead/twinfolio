"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Admin gate UI shown by the admin layout when locked. With ADMIN_TOKEN set it's
 * a password form that exchanges the secret for the `tw_admin` session cookie
 * (POST /api/admin/login). Without a token configured (a misconfigured deploy)
 * it explains how to set one — no database, just one env secret.
 */
export function AdminLogin({ hasToken }: { hasToken: boolean }) {
  const t = useTranslations("adminChrome");
  const [password, setPassword] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        // Full reload so the server layout re-evaluates the new cookie.
        window.location.reload();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      setError(data.message ?? t("incorrectPassword"));
    } catch {
      setError(t("serverUnreachable"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-5 px-6">
      <div className="bg-muted flex size-14 items-center justify-center rounded-full">
        <Lock className="text-muted-foreground size-6" aria-hidden />
      </div>
      <div className="space-y-1 text-center">
        <h1 className="text-xl font-semibold">{t("adminStudio")}</h1>
        <p className="text-muted-foreground text-sm">
          {hasToken
            ? t("enterPasswordPrompt")
            : t("noPasswordSet")}
        </p>
      </div>

      {hasToken ? (
        <form onSubmit={submit} className="w-full space-y-3">
          <div className="relative">
            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t("passwordPlaceholder")}
              autoFocus
              autoComplete="current-password"
              className={cn(
                "border-input bg-background focus-visible:border-ring focus-visible:ring-ring/25 h-11 w-full rounded-lg border pe-10 ps-3.5 text-sm shadow-xs outline-none transition-[color,box-shadow,border-color] focus-visible:ring-[3px]",
                error && "border-destructive",
              )}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? t("hidePassword") : t("showPassword")}
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full transition-colors"
            >
              {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          {error ? <p className="text-destructive text-xs">{error}</p> : null}
          <Button type="submit" disabled={!password || busy} className="w-full">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {busy ? t("checking") : t("unlockStudio")}
          </Button>
        </form>
      ) : (
        <div className="border-border bg-muted/30 text-muted-foreground w-full space-y-2 rounded-lg border p-4 text-start text-xs leading-relaxed">
          <p>
            {t("setupSetPrefix")}{" "}
            <code className="bg-muted rounded px-1 py-0.5 font-mono">ADMIN_TOKEN</code>{" "}
            {t("setupMiddle")} <em>{t("setupIs")}</em> {t("setupSuffix")}
          </p>
          <p className="font-mono break-all">
            ADMIN_TOKEN={"{"}{t("setupTokenPlaceholder")}{"}"}
          </p>
        </div>
      )}

      <Link
        href="/"
        className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
      >
        {t("backToSite")}
      </Link>
    </div>
  );
}
