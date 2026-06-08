"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Github, Loader2, Plug, Unplug } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { GitHubStatus } from "@/app/api/github/status/route";

/**
 * "Connect GitHub" — the device-flow path to git-mode admin (see
 * lib/config/github-auth). One OAuth authorization, no PAT, no env vars: saving
 * in the Studio then commits to the owner's repo and redeploys. Self-contained
 * island; renders its own Card on the Deploy page.
 */

type Phase = "idle" | "starting" | "pending" | "error";

type StartResponse = {
  userCode: string;
  verificationUri: string;
  interval: number;
  expiresIn: number;
};

type GitHubConnectProps = {
  /** Fires whenever the resolved `status.connected` changes (on load + after the device flow). */
  onConnectedChange?: (connected: boolean) => void;
};

export function GitHubConnect({ onConnectedChange }: GitHubConnectProps = {}) {
  const t = useTranslations("adminDeploy.connect");
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [device, setDevice] = useState<StartResponse | null>(null);
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const polling = useRef(false);
  // Keep the latest callback in a ref so the notify-effect can depend only on
  // status.connected (not the parent's possibly-unstable function identity).
  // Sync in an effect (never during render) so a mid-render ref write can't
  // trip react-hooks/refs.
  const onConnectedChangeRef = useRef(onConnectedChange);
  useEffect(() => {
    onConnectedChangeRef.current = onConnectedChange;
  });

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/github/status", { cache: "no-store" });
      if (res.ok) setStatus((await res.json()) as GitHubStatus);
    } catch {
      /* leave status null → renders nothing until known */
    }
  }, []);

  // Fetch-on-mount with .then() so setState lands in a callback, not the effect body.
  useEffect(() => {
    let active = true;
    fetch("/api/github/status", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<GitHubStatus>) : null))
      .then((data) => {
        if (active && data) setStatus(data);
      })
      .catch(() => {});
    return () => {
      active = false;
      polling.current = false;
    };
  }, []);

  // Notify the parent whenever the resolved connected-state changes — covers
  // initial load and the moment the device flow completes (loadStatus refetch).
  useEffect(() => {
    if (!status) return;
    onConnectedChangeRef.current?.(status.connected);
  }, [status?.connected, status]);

  const handleConnect = useCallback(async () => {
    setPhase("starting");
    setError("");

    // Recursive poll loop — a hoisted local function so it can reference itself
    // safely. Stops on connect, error, the expiry deadline, or cancel.
    async function loop(intervalMs: number, deadline: number): Promise<void> {
      if (!polling.current) return;
      if (Date.now() > deadline) {
        polling.current = false;
        setPhase("error");
        setError(t("expired"));
        return;
      }
      try {
        const res = await fetch("/api/github/device/poll", { method: "POST" });
        const data = (await res.json()) as { status?: string; error?: string; interval?: number };
        if (!polling.current) return;
        if (data.status === "connected") {
          polling.current = false;
          setPhase("idle");
          setDevice(null);
          await loadStatus();
          return;
        }
        if (data.status === "error") {
          polling.current = false;
          setPhase("error");
          setError(data.error ?? "unknown");
          return;
        }
        const next = data.interval ? data.interval * 1000 : intervalMs;
        setTimeout(() => void loop(next, deadline), next);
      } catch {
        // transient — keep trying until the deadline
        setTimeout(() => void loop(intervalMs, deadline), intervalMs);
      }
    }

    try {
      const res = await fetch("/api/github/device/start", { method: "POST" });
      if (!res.ok) {
        setPhase("error");
        setError(String(res.status));
        return;
      }
      const data = (await res.json()) as StartResponse;
      setDevice(data);
      setPhase("pending");
      polling.current = true;
      const deadline = Date.now() + (data.expiresIn || 900) * 1000;
      setTimeout(() => void loop(data.interval * 1000, deadline), data.interval * 1000);
    } catch {
      setPhase("error");
      setError("network");
    }
  }, [loadStatus, t]);

  const handleCancel = useCallback(() => {
    polling.current = false;
    setPhase("idle");
    setDevice(null);
  }, []);

  const handleDisconnect = useCallback(async () => {
    await fetch("/api/github/disconnect", { method: "POST" }).catch(() => {});
    await loadStatus();
  }, [loadStatus]);

  const copyCode = useCallback(async () => {
    if (!device) return;
    try {
      await navigator.clipboard.writeText(device.userCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — the code is visible to type manually */
    }
  }, [device]);

  if (!status) return null;

  const repoLabel = status.owner && status.repo ? `${status.owner}/${status.repo}` : t("yourRepo");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Github className="h-4 w-4" /> {t("cardTitle")}
        </CardTitle>
        <CardDescription>{t("cardDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {/* Connected via the device-flow cookie */}
        {status.connected ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-green-600/30 bg-green-600/5 px-4 py-3">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-green-600" />
              <span>
                {status.login ? t("connectedAs", { login: status.login }) : t("connected")}
                {" — "}
                {t("committingTo", { repo: repoLabel })}
              </span>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={handleDisconnect}>
              <Unplug className="h-4 w-4" /> {t("disconnect")}
            </Button>
          </div>
        ) : status.envMode ? (
          /* Git-mode already on via env-var PAT */
          <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-muted-foreground">
            {t("envMode", { repo: repoLabel })}
          </p>
        ) : !status.available ? (
          /* The deploy hasn't set the shared OAuth App client id yet */
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3">
            <p className="font-medium text-foreground">{t("unavailableTitle")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.rich("unavailable", {
                code: (c) => <code className="font-mono">{c}</code>,
              })}
            </p>
          </div>
        ) : phase === "pending" && device ? (
          /* Device flow in progress — show the code + verification URL */
          <div className="space-y-3 rounded-lg border border-border px-4 py-4">
            <p className="text-muted-foreground">
              {t.rich("step1", {
                link: () => (
                  <a
                    href={device.verificationUri}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-foreground underline underline-offset-2"
                  >
                    {device.verificationUri.replace(/^https?:\/\//, "")}
                  </a>
                ),
              })}
            </p>
            <div className="flex items-center gap-2">
              <code className="rounded-md border border-border bg-muted px-3 py-1.5 font-mono text-lg tracking-widest">
                {device.userCode}
              </code>
              <Button type="button" variant="outline" size="sm" onClick={copyCode}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? t("copied") : t("copyCode")}
              </Button>
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("waiting")}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={device.verificationUri}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  {t("openGithub")} <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <Button type="button" variant="ghost" size="sm" onClick={handleCancel}>
                  {t("cancel")}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          /* Idle / error — the Connect button */
          <div className="space-y-3">
            <Button type="button" onClick={handleConnect} disabled={phase === "starting"}>
              {phase === "starting" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plug className="h-4 w-4" />
              )}
              {phase === "starting" ? t("connecting") : t("connectButton")}
            </Button>
            <p className="text-xs text-muted-foreground">
              {t("committingHint", { repo: repoLabel })}
            </p>
            {phase === "error" ? (
              <p className="text-xs text-destructive">{t("error", { error })}</p>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
