"use client";

import { useCallback, useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, Github, Loader2, Lock, Rocket } from "lucide-react";
import { useTranslations } from "next-intl";

import type { StepProps } from "@/components/onboarding/types";
import { AdminTokenField } from "@/components/onboarding/admin-token-field";
import { GitHubConnect } from "@/components/admin/github-connect";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * "Go live" — the final onboarding step. Connect GitHub (reusing the Studio's
 * <GitHubConnect/> island), publish the local clone to a fresh repo, then hand
 * off to Vercel's import flow for a live URL. The actual git work runs in
 * /api/github/publish (local-dev only).
 */

type PublishState = "idle" | "publishing" | "published" | "error";

/** Slug a persona name into a GitHub-safe default repo name. */
function slugifyRepoName(name: string | undefined): string {
  const slug = (name ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "my-twinfolio";
}

export function GoLiveStep({ draft, serverFlags }: StepProps) {
  const t = useTranslations("onboarding");

  const defaultRepoName = useMemo(
    () => slugifyRepoName(draft.persona.name),
    [draft.persona.name],
  );

  const [repoName, setRepoName] = useState<string>(defaultRepoName);
  const [state, setState] = useState<PublishState>("idle");
  const [errorKey, setErrorKey] = useState<string>("");
  const [repo, setRepo] = useState<string>("");
  const [repoUrl, setRepoUrl] = useState<string>("");
  // ServerFlags carries hasAdminToken from the server, but we also track "set"
  // optimistically so the gate clears the moment the owner saves (same approach
  // the models step uses) — admin-is-set = server flag OR local optimistic.
  const [adminSet, setAdminSet] = useState<boolean>(false);
  // GitHub connection state, mirrored from <GitHubConnect/> via onConnectedChange.
  const [ghConnected, setGhConnected] = useState<boolean>(false);

  const adminIsSet = serverFlags.hasAdminToken || adminSet;

  const publish = useCallback(async () => {
    const name = repoName.trim();
    if (!name) return;
    setState("publishing");
    setErrorKey("");
    try {
      const res = await fetch("/api/github/publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        repo?: string;
        url?: string;
        error?: string;
      };
      if (res.ok && data.ok && data.url) {
        setRepo(data.repo ?? name);
        setRepoUrl(data.url);
        setState("published");
        return;
      }
      setErrorKey(data.error ?? String(res.status));
      setState("error");
    } catch {
      setErrorKey("network");
      setState("error");
    }
  }, [repoName]);

  const published = state === "published";
  const vercelImportUrl = published
    ? `https://vercel.com/new/import?s=${encodeURIComponent(repoUrl)}`
    : "";

  return (
    <div className="space-y-8">
      {/* 0) Protect /admin — set a password BEFORE going live so the deployed
          Studio isn't open to everyone. */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4" /> {t("golive.admin.title")}
          </CardTitle>
          <CardDescription>{t("golive.admin.description")}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm">
          <AdminTokenField present={adminSet} onSaved={() => setAdminSet(true)} />
        </CardContent>
      </Card>

      {/* 1) Connect GitHub — reuse the Studio's device-flow island. */}
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t("golive.connectIntro")}
        </p>
        <GitHubConnect onConnectedChange={setGhConnected} />
      </div>

      {/* 2) Publish to GitHub. */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Github className="h-4 w-4" /> {t("golive.publishTitle")}
          </CardTitle>
          <CardDescription>{t("golive.publishDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="space-y-1.5">
            <Label htmlFor="golive-repo-name">{t("golive.repoNameLabel")}</Label>
            <Input
              id="golive-repo-name"
              value={repoName}
              onChange={(e) => setRepoName(e.target.value)}
              disabled={state === "publishing" || published}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
            />
          </div>

          {published ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-green-600/30 bg-green-600/5 px-4 py-3">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
              <span>{t("golive.published", { repo })}</span>
              <a
                href={repoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
              >
                {repoUrl.replace(/^https?:\/\//, "")}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <div className="space-y-2">
              <Button
                type="button"
                onClick={publish}
                disabled={
                  !adminIsSet ||
                  !ghConnected ||
                  state === "publishing" ||
                  !repoName.trim()
                }
              >
                {state === "publishing" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Github className="h-4 w-4" />
                )}
                {state === "publishing" ? t("golive.publishing") : t("golive.publishButton")}
              </Button>
              {/* Most-informative hint wins: admin-not-set → connect-first. */}
              {!adminIsSet ? (
                <p className="text-xs text-muted-foreground">{t("golive.needAdmin")}</p>
              ) : !ghConnected ? (
                <p className="text-xs text-muted-foreground">{t("golive.needConnectFirst")}</p>
              ) : null}
            </div>
          )}

          {state === "error" ? (
            <p className="text-xs text-destructive">
              {errorKey === "not_connected"
                ? t("golive.needConnect")
                : errorKey === "local_only"
                  ? t("golive.localOnly")
                  : t("golive.publishError", { error: errorKey })}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* 3) Deploy to Vercel — enabled only after a successful publish. */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Rocket className="h-4 w-4" /> {t("golive.deployTitle")}
          </CardTitle>
          <CardDescription>{t("golive.deployDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {published && adminIsSet ? (
            <Button asChild>
              <a href={vercelImportUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" /> {t("golive.deployButton")}
              </a>
            </Button>
          ) : (
            <Button type="button" disabled>
              <ExternalLink className="h-4 w-4" /> {t("golive.deployButton")}
            </Button>
          )}
          {/* An unprotected /admin on a live URL is wide open — block deploy too. */}
          {!adminIsSet ? (
            <p className="text-xs text-muted-foreground">{t("golive.needAdmin")}</p>
          ) : null}
          <p className="text-xs text-muted-foreground">{t("golive.doneNote")}</p>
        </CardContent>
      </Card>
    </div>
  );
}

export default GoLiveStep;
