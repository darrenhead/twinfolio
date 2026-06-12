import { headers } from "next/headers";
import { CheckCircle2, XCircle, ExternalLink, Globe } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { getConfigStore } from "@/lib/config/get-store";
import { githubAuthFromCookie } from "@/lib/config/github-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GitHubConnect } from "@/components/admin/github-connect";
import { CopyButton } from "./copy-button";

export const runtime = "nodejs";

type Pre = { label: string; ok: boolean; required: boolean; detail: string };

export default async function DeployPage() {
  const t = await getTranslations("adminDeploy");
  const backend = config.rag.backend;
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const hasGemini = Boolean(resolveGeminiApiKey());
  const storeName = config.rag.storeName.trim();
  const hasStore = storeName.length > 0;
  const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  const isGithub = process.env.CONFIG_STORE === "github";
  const hasGithub = Boolean(
    process.env.GITHUB_TOKEN && process.env.GITHUB_OWNER && process.env.GITHUB_REPO,
  );
  const hasAdminGate = Boolean(process.env.ADMIN_TOKEN);
  // Resolve the EFFECTIVE store: a "Connect GitHub" cookie connection beats the
  // env PAT path beats local files — same resolution the save routes use, so
  // the header never contradicts the Connect card below it.
  const auth = githubAuthFromCookie((await headers()).get("cookie"));
  const storeLabel = getConfigStore(auth).label;

  // The checklist is backend-aware: the shipped default (local vectors) runs on
  // the OpenRouter key + Blob and needs NO Gemini store; File Search needs the
  // Gemini key + store name. Blob also carries live corpus edits either way.
  const preflight: Pre[] = [
    {
      label: "OPENROUTER_API_KEY",
      ok: hasOpenRouter,
      required: false,
      detail: hasOpenRouter
        ? backend === "local"
          ? t("preflight.openrouter.onLocal")
          : t("preflight.openrouter.on")
        : backend === "local"
          ? t("preflight.openrouter.offLocal")
          : t("preflight.openrouter.off"),
    },
    ...(backend === "filesearch"
      ? [
          {
            label: t("preflight.gemini.label"),
            ok: hasGemini,
            required: false,
            detail: hasGemini ? t("preflight.gemini.on") : t("preflight.gemini.off"),
          },
          {
            label: "GEMINI_FILE_SEARCH_STORE_NAME",
            ok: hasStore,
            required: false,
            detail: hasStore ? storeName : t("preflight.store.off"),
          },
        ]
      : []),
    ...(backend !== "none"
      ? [
          {
            label: "BLOB_READ_WRITE_TOKEN",
            ok: hasBlob,
            required: false,
            // Always carry the honest disclosure: Blob objects are public-by-URL.
            detail: `${hasBlob ? t("preflight.blob.on") : t("preflight.blob.off")} ${t("preflight.blob.publicNote")}`,
          },
        ]
      : []),
    {
      label: t("preflight.adminToken.label"),
      ok: hasAdminGate,
      required: true,
      detail: hasAdminGate
        ? t("preflight.adminToken.on")
        : t("preflight.adminToken.off"),
    },
    {
      label: t("preflight.gitMode.label"),
      ok: Boolean(auth) || !isGithub || hasGithub,
      required: false,
      detail: auth
        ? t("preflight.gitMode.onConnected", {
            login: auth.login ?? auth.owner,
            repo: `${auth.owner}/${auth.repo}`,
          })
        : isGithub
          ? hasGithub
            ? t("preflight.gitMode.onCommit")
            : t("preflight.gitMode.onIncomplete")
          : t("preflight.gitMode.off"),
    },
  ];

  const envBlock = [
    backend === "local"
      ? "# Required for live chat AND for building the local knowledge index"
      : "# Required for live chat",
    "OPENROUTER_API_KEY=",
    "",
    ...(backend === "filesearch"
      ? [
          "# Retrieval (Gemini File Search)",
          "GEMINI_API_KEY=",
          // The store name is not a secret — prefill it when the app knows it.
          `GEMINI_FILE_SEARCH_STORE_NAME=${storeName}`,
          "",
        ]
      : []),
    ...(backend !== "none"
      ? [
          "# Live corpus edits + re-index on the deployed site (Vercel Blob)",
          "BLOB_READ_WRITE_TOKEN=",
          "",
        ]
      : []),
    "# Public identity",
    `NEXT_PUBLIC_SITE_NAME=${config.site.name}`,
    `NEXT_PUBLIC_SITE_URL=${config.site.url}`,
    "",
    "# Admin gate (REQUIRED in production — long random value; it's the /admin password)",
    "ADMIN_TOKEN=",
    "# Anonymizes the usage meter's visitor hashes (recommended — any random string)",
    "USAGE_SALT=",
    "# Owner usage-cap bypass (optional — NOT admin auth)",
    "OWNER_EMAIL=",
    "",
    "# Git-mode admin via a PAT — only for the env-var path; skip if you use Connect GitHub",
    "# CONFIG_STORE=github",
    "# GITHUB_TOKEN=",
    "# GITHUB_OWNER=",
    "# GITHUB_REPO=",
    "# GITHUB_BRANCH=main",
  ].join("\n");

  const requiredMissing = preflight.filter((p) => p.required && !p.ok).length;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.rich("subtitle", {
            store: storeLabel,
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </p>
      </header>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>{t("preflight.cardTitle")}</CardTitle>
              <CardDescription>
                {requiredMissing === 0
                  ? t("preflight.allPass")
                  : t("preflight.needAttention", { count: requiredMissing })}
              </CardDescription>
            </div>
            <Badge variant={requiredMissing === 0 ? "secondary" : "destructive"}>
              {requiredMissing === 0 ? t("preflight.statusReady") : t("preflight.statusActionNeeded")}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {preflight.map((p) => (
              <li key={p.label} className="flex items-start gap-3 px-4 py-3">
                {p.ok ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                ) : (
                  <XCircle
                    className={`mt-0.5 h-5 w-5 shrink-0 ${p.required ? "text-destructive" : "text-muted-foreground"}`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm">{p.label}</span>
                    {p.required ? (
                      <Badge variant="outline" className="text-[10px]">
                        {t("preflight.tagRequired")}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">
                        {t("preflight.tagOptional")}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 break-words text-xs text-muted-foreground">{p.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <GitHubConnect />

      <Card>
        <CardHeader>
          <CardTitle>{t("vercel.cardTitle")}</CardTitle>
          <CardDescription>{t("vercel.cardDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ol className="list-decimal space-y-2 ps-5 text-muted-foreground">
            <li>{t("vercel.step1")}</li>
            <li>
              {t.rich("vercel.step2", {
                strong: (chunks) => <strong>{chunks}</strong>,
              })}
            </li>
            <li>{t("vercel.step3")}</li>
            <li>{t("vercel.step4")}</li>
          </ol>
          <a
            href="https://vercel.com/new"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
          >
            {t("vercel.openButton")}
            <ExternalLink className="h-4 w-4" />
          </a>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>{t("env.cardTitle")}</CardTitle>
              <CardDescription>{t("env.cardDescription")}</CardDescription>
            </div>
            <CopyButton text={envBlock} label={t("env.copyButton")} />
          </div>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-md border border-border bg-muted px-4 py-3 font-mono text-xs leading-relaxed">
            <code>{envBlock}</code>
          </pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-4 w-4" /> {t("domain.cardTitle")}
          </CardTitle>
          <CardDescription>{t("domain.cardDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            {t.rich("domain.body", {
              code: (chunks) => <code className="font-mono">{chunks}</code>,
            })}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
