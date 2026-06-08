import { CheckCircle2, XCircle, ExternalLink, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { getConfigStore } from "@/lib/config/get-store";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GitHubConnect } from "@/components/admin/github-connect";
import { CopyButton } from "./copy-button";

export const runtime = "nodejs";

type Pre = { label: string; ok: boolean; required: boolean; detail: string };

export default function DeployPage() {
  const t = useTranslations("adminDeploy");
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const hasGemini = Boolean(resolveGeminiApiKey());
  const hasStore = config.rag.storeName.trim().length > 0;
  const isGithub = process.env.CONFIG_STORE === "github";
  const hasGithub = Boolean(
    process.env.GITHUB_TOKEN && process.env.GITHUB_OWNER && process.env.GITHUB_REPO,
  );
  const hasAdminGate = Boolean(process.env.ADMIN_TOKEN);
  const storeLabel = getConfigStore().label;

  const preflight: Pre[] = [
    {
      label: "OPENROUTER_API_KEY",
      ok: hasOpenRouter,
      required: false,
      detail: hasOpenRouter ? t("preflight.openrouter.on") : t("preflight.openrouter.off"),
    },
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
      detail: hasStore ? config.rag.storeName : t("preflight.store.off"),
    },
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
      ok: !isGithub || hasGithub,
      required: false,
      detail: isGithub
        ? hasGithub
          ? t("preflight.gitMode.onCommit")
          : t("preflight.gitMode.onIncomplete")
        : t("preflight.gitMode.off"),
    },
  ];

  const envBlock = [
    "# Required for live chat",
    "OPENROUTER_API_KEY=",
    "",
    "# RAG (optional but recommended)",
    "GEMINI_API_KEY=",
    "GEMINI_FILE_SEARCH_STORE_NAME=",
    "",
    "# Public identity",
    `NEXT_PUBLIC_SITE_NAME=${config.site.name}`,
    `NEXT_PUBLIC_SITE_URL=${config.site.url}`,
    "",
    "# Admin gate (REQUIRED in production — long random value; unlock via tw_admin cookie)",
    "ADMIN_TOKEN=",
    "# Owner usage-cap bypass (optional — NOT admin auth)",
    "OWNER_EMAIL=",
    "",
    "# Git-mode admin (optional)",
    "CONFIG_STORE=github",
    "GITHUB_TOKEN=",
    "GITHUB_OWNER=",
    "GITHUB_REPO=",
    "GITHUB_BRANCH=main",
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
