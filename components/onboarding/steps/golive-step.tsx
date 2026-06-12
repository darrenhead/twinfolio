"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Github,
  KeyRound,
  Loader2,
  Lock,
  Rocket,
} from "lucide-react";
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
import { cn } from "@/lib/utils";

/**
 * "Go live" — the final onboarding step. Connect GitHub (reusing the Studio's
 * <GitHubConnect/> island), publish the local clone to a fresh repo, hand the
 * owner their env vars to re-enter on Vercel (nothing in .env.local travels
 * with the repo), then open Vercel's import flow for a live URL. The actual
 * git work runs in /api/github/publish (local-dev only).
 */

type PublishState = "idle" | "publishing" | "published" | "error";

/** One row of the "copy your settings to Vercel" checklist. */
type EnvRow = {
  /** The exact env var name to create on Vercel. */
  name: string;
  /** i18n suffix under golive.env.* explaining what the var does. */
  hintKey: "adminTokenHint" | "openRouterHint" | "geminiHint" | "storeNameHint" | "siteUrlHint";
  required: boolean;
};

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
  // ServerFlags carries hasAdminToken from the server, but we also track an
  // optimistic local override so the gate reflects a save/remove instantly
  // (same approach the models step uses) — null defers to the server flag.
  const [adminOverride, setAdminOverride] = useState<boolean | null>(null);
  // GitHub connection state, mirrored from <GitHubConnect/> via onConnectedChange.
  const [ghConnected, setGhConnected] = useState<boolean>(false);

  const adminIsSet = adminOverride ?? serverFlags.hasAdminToken;

  // Locally-saved values for the copy-to-Vercel buttons, from the dev-only
  // GET /api/keys/values. Unavailable (deployed / locked) → empty map and the
  // checklist degrades to names + set/unset status. Values never get logged.
  const [envValues, setEnvValues] = useState<Record<string, string>>({});
  const loadEnvValues = useCallback(async () => {
    try {
      const res = await fetch("/api/keys/values", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        values?: Record<string, string>;
      };
      if (data.values) setEnvValues(data.values);
    } catch {
      /* keep whatever we had — the checklist still shows names + status */
    }
  }, []);
  useEffect(() => {
    void loadEnvValues();
  }, [loadEnvValues]);

  // Which env vars THIS twin needs on Vercel — conditional on the chosen RAG
  // backend (the Gemini pair only matters for File Search retrieval).
  const envRows = useMemo<EnvRow[]>(() => {
    const rows: EnvRow[] = [
      { name: "ADMIN_TOKEN", hintKey: "adminTokenHint", required: true },
      { name: "OPENROUTER_API_KEY", hintKey: "openRouterHint", required: true },
    ];
    if (draft.rag.backend === "filesearch") {
      rows.push({ name: "GEMINI_API_KEY", hintKey: "geminiHint", required: true });
      rows.push({
        name: "GEMINI_FILE_SEARCH_STORE_NAME",
        hintKey: "storeNameHint",
        required: true,
      });
    }
    rows.push({ name: "NEXT_PUBLIC_SITE_URL", hintKey: "siteUrlHint", required: false });
    return rows;
  }, [draft.rag.backend]);

  // "Set locally" status per var — a fetched value wins; otherwise fall back
  // to the server flags captured at page load.
  const envIsSet = useCallback(
    (name: string): boolean => {
      if (envValues[name]) return true;
      switch (name) {
        case "ADMIN_TOKEN":
          return adminIsSet;
        case "OPENROUTER_API_KEY":
          return serverFlags.hasOpenRouter;
        case "GEMINI_API_KEY":
          return serverFlags.hasGemini;
        case "GEMINI_FILE_SEARCH_STORE_NAME":
          return serverFlags.storeName.length > 0;
        default:
          return false;
      }
    },
    [envValues, adminIsSet, serverFlags],
  );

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
  // The import deep-link carries env hints (names only — values never leave
  // this machine), so Vercel's import screen prompts for the same vars the
  // checklist lists. envLink points at the deploy guide in the OWNER's new repo.
  const vercelImportUrl = useMemo(() => {
    if (!published || !repoUrl) return "";
    const params = new URLSearchParams({
      s: repoUrl,
      env: envRows.filter((r) => r.required).map((r) => r.name).join(","),
      envDescription: t("golive.env.vercelPrompt"),
      envLink: `${repoUrl}/blob/main/docs/deploy.md`,
    });
    return `https://vercel.com/new/import?${params.toString()}`;
  }, [published, repoUrl, envRows, t]);

  return (
    <div className="space-y-8">
      {/* 0) Protect /admin — choose the password BEFORE going live. It guards
          the local dev Studio immediately; the deployed /admin only unlocks
          once the same value is set as ADMIN_TOKEN on the host (the env
          checklist below carries it across). */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4" /> {t("golive.admin.title")}
          </CardTitle>
          <CardDescription>{t("golive.admin.description")}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm">
          <AdminTokenField
            present={adminIsSet}
            onSaved={(present) => {
              setAdminOverride(present);
              // Refresh the checklist values so the new password is copyable.
              void loadEnvValues();
            }}
          />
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
                : errorKey === "finish_setup_first"
                  ? t("golive.finishSetupFirst")
                  : errorKey === "local_only"
                    ? t("golive.localOnly")
                    : t("golive.publishError", { error: errorKey })}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* 2b) Env hand-off — every secret lives only in this machine's
          .env.local, so the live site needs its own copies. Always visible
          (worth reading before publishing), emphasized once published — that's
          the moment the owner is about to open Vercel. */}
      <Card className={published ? "border-primary/50" : undefined}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4" /> {t("golive.env.title")}
          </CardTitle>
          <CardDescription>{t("golive.env.description")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <ul className="space-y-3">
            {envRows.map((row) => (
              <EnvVarRow
                key={row.name}
                name={row.name}
                hint={t(`golive.env.${row.hintKey}`)}
                required={row.required}
                isSet={envIsSet(row.name)}
                value={envValues[row.name] ?? ""}
              />
            ))}
          </ul>
          {/* The local backend builds its index during the Vercel build — that
              needs the OpenRouter key, so flag its absence loudly. */}
          {draft.rag.backend === "local" && !envIsSet("OPENROUTER_API_KEY") ? (
            <p className="flex items-start gap-2 rounded-lg border border-amber-600/30 bg-amber-600/5 px-3 py-2 text-xs text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{t("golive.env.localBuildWarning")}</span>
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">{t("golive.env.note")}</p>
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
          {/* The deployed /admin only unlocks via ADMIN_TOKEN — make sure a
              password exists before sending the owner off to deploy. */}
          {!adminIsSet ? (
            <p className="text-xs text-muted-foreground">{t("golive.needAdmin")}</p>
          ) : null}
          <p className="text-xs text-muted-foreground">{t("golive.doneNote")}</p>
        </CardContent>
      </Card>
    </div>
  );
}

type EnvVarRowProps = {
  name: string;
  hint: string;
  required: boolean;
  isSet: boolean;
  /** Local value — "" when unknown (not set, or the values endpoint refused). */
  value: string;
};

/** One env var in the copy-to-Vercel checklist: name + status + copy buttons,
 *  with the value masked behind a reveal toggle (it's a secret on screen). */
function EnvVarRow({ name, hint, required, isSet, value }: EnvVarRowProps) {
  const t = useTranslations("onboarding");
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState<"name" | "value" | null>(null);

  const copy = useCallback(async (what: "name" | "value", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      /* clipboard blocked — no-op */
    }
  }, []);

  return (
    <li className="rounded-lg border px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <code className="font-mono text-xs font-medium">{name}</code>
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
          {required ? t("golive.env.required") : t("golive.env.recommended")}
        </span>
        <span
          className={cn(
            "ms-auto flex items-center gap-1 text-xs",
            isSet ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
          )}
        >
          {isSet ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
          {isSet ? t("golive.env.setLocally") : t("golive.env.notSet")}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void copy("name", name)}
        >
          {copied === "name" ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied === "name" ? t("golive.env.copied") : t("golive.env.copyName")}
        </Button>
        {value ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copy("value", value)}
            >
              {copied === "value" ? (
                <Check className="h-3.5 w-3.5 text-green-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied === "value" ? t("golive.env.copied") : t("golive.env.copyValue")}
            </Button>
            <span className="max-w-[14rem] truncate font-mono text-xs text-muted-foreground">
              {show ? value : "••••••••••"}
            </span>
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label={show ? t("golive.env.hideValue") : t("golive.env.showValue")}
            >
              {show ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden />
              )}
            </button>
          </>
        ) : null}
      </div>
    </li>
  );
}

export default GoLiveStep;
