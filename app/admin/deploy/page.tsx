import { CheckCircle2, XCircle, ExternalLink, Globe } from "lucide-react";
import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { getConfigStore } from "@/lib/config/get-store";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "./copy-button";

export const runtime = "nodejs";

type Pre = { label: string; ok: boolean; required: boolean; detail: string };

export default function DeployPage() {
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
      detail: hasOpenRouter ? "Chat will use live models." : "Without it, chat runs in demo mode.",
    },
    {
      label: "Gemini API key",
      ok: hasGemini,
      required: false,
      detail: hasGemini ? "Retrieval is available." : "Without it, chat answers from persona only.",
    },
    {
      label: "GEMINI_FILE_SEARCH_STORE_NAME",
      ok: hasStore,
      required: false,
      detail: hasStore ? config.rag.storeName : "Provision a store to enable citations.",
    },
    {
      label: "ADMIN_TOKEN (admin gate)",
      ok: hasAdminGate,
      required: true,
      detail: hasAdminGate
        ? "The deployed Studio is protected — unlock it with a matching tw_admin cookie."
        : "Set ADMIN_TOKEN before deploying, or /admin stays locked in production. (OWNER_EMAIL does NOT gate admin — it only bypasses usage caps.)",
    },
    {
      label: "Git-mode admin (CONFIG_STORE=github + GITHUB_*)",
      ok: !isGithub || hasGithub,
      required: false,
      detail: isGithub
        ? hasGithub
          ? "Saves will commit to your repo."
          : "CONFIG_STORE=github but GITHUB_* is incomplete — saves will fall back to local files."
        : "Optional: set CONFIG_STORE=github to edit the deployed site without a database.",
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
        <h1 className="text-2xl font-semibold tracking-tight">Deploy</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Ship your twin to the world. Currently saving to <strong>{storeLabel}</strong>.
        </p>
      </header>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>Preflight</CardTitle>
              <CardDescription>
                {requiredMissing === 0
                  ? "All required checks pass. You can deploy safely."
                  : `${requiredMissing} required item${requiredMissing === 1 ? "" : "s"} need attention.`}
              </CardDescription>
            </div>
            <Badge variant={requiredMissing === 0 ? "secondary" : "destructive"}>
              {requiredMissing === 0 ? "Ready" : "Action needed"}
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
                        required
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">
                        optional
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

      <Card>
        <CardHeader>
          <CardTitle>Deploy to Vercel</CardTitle>
          <CardDescription>The fastest path to a live URL.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
            <li>Push this repo to GitHub.</li>
            <li>
              In Vercel, <strong>Add New → Project</strong> and import the repo (framework auto-detects
              as Next.js).
            </li>
            <li>Add the environment variables below under Project → Settings → Environment Variables.</li>
            <li>Deploy. Your twin is live.</li>
          </ol>
          <a
            href="https://vercel.com/new"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
          >
            Open Vercel
            <ExternalLink className="h-4 w-4" />
          </a>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>Environment variables</CardTitle>
              <CardDescription>Paste into Vercel and fill in the secrets.</CardDescription>
            </div>
            <CopyButton text={envBlock} label="Copy env" />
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
            <Globe className="h-4 w-4" /> Custom domain
          </CardTitle>
          <CardDescription>Make it yours.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            In Vercel → Project → Settings → Domains, add your domain and follow the DNS
            instructions. Then update <code className="font-mono">NEXT_PUBLIC_SITE_URL</code> to the
            final URL so metadata and link previews resolve correctly.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
