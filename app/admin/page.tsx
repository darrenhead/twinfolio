import Link from "next/link";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getTranslations } from "next-intl/server";
import { CheckCircle2, Circle, ArrowRight, Mic, Plus } from "lucide-react";
import { config } from "@/lib/config";
import { isUnconfigured } from "@/lib/config/is-default";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { SAMPLE_SENTINEL } from "@/lib/rag/example-corpus";
import { vectorsStatus } from "@/lib/rag/vectors-file";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

type Check = {
  label: string;
  done: boolean;
  hint: string;
  href: string;
};

/**
 * Does the corpus hold anything the OWNER added? The shipped Lena samples are
 * sentinel-tagged text files (same check the /welcome wizard uses), so a fresh
 * clone that only carries the demo docs counts as "no content yet".
 */
function contentHasFiles(dir: string): boolean {
  try {
    const base = join(process.cwd(), dir);
    const entries = readdirSync(base, { withFileTypes: true });
    return entries.some((e) => {
      if (!e.isFile() || !/\.(md|mdx|txt|pdf)$/i.test(e.name)) return false;
      // Drop demo samples: the sentinel only lives in shipped text files.
      if (/\.(md|mdx|txt)$/i.test(e.name)) {
        try {
          if (readFileSync(join(base, e.name), "utf8").includes(SAMPLE_SENTINEL)) return false;
        } catch {
          /* unreadable — count it */
        }
      }
      return true;
    });
  } catch {
    return false;
  }
}

export default async function AdminDashboardPage() {
  const t = await getTranslations("adminDashboard");
  // "Persona written" = no longer the shipped example/placeholder name — the
  // same detector that drives the first-run /welcome redirect.
  const personaEdited = !isUnconfigured(config);
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const hasGemini = Boolean(resolveGeminiApiKey());
  const hasStoreName = config.rag.storeName.trim().length > 0;
  const hasProjects = config.projects.length >= 1;
  // Theme is "customized" once the writable theme.css differs from default radius
  // OR persona has been edited (proxy — theme details live in module B). We use a
  // simple, honest signal: a non-default primary color is not visible from here,
  // so we treat the presence of a customized site name as the theme touch-point.
  const themeCustomized = config.site.name !== "Twinfolio";
  const hasContent = contentHasFiles(config.rag.contentDir);

  // Retrieval is backend-aware: the shipped default (local vectors) needs an
  // OpenRouter key (it powers the embeddings) plus a built index; File Search
  // needs a Gemini key plus a provisioned store; "none" is a deliberate choice,
  // not an unfinished step.
  const backend = config.rag.backend;
  const localIndex = backend === "local" ? await vectorsStatus() : null;
  const ragCheck: Check =
    backend === "local"
      ? {
          label: t("checks.rag.labelLocal"),
          done: hasOpenRouter && (localIndex?.chunks ?? 0) > 0,
          hint: hasOpenRouter ? t("checks.rag.hintLocalNoIndex") : t("checks.rag.hintLocalNoKey"),
          href: "/admin/settings/keys",
        }
      : backend === "filesearch"
        ? {
            label: t("checks.rag.labelFilesearch"),
            done: hasGemini && hasStoreName,
            hint: hasGemini ? t("checks.rag.hintProvision") : t("checks.rag.hintNoKey"),
            href: "/admin/settings/keys",
          }
        : {
            label: t("checks.rag.labelNone"),
            done: true,
            hint: t("checks.rag.hintOff"),
            href: "/admin/settings/keys",
          };

  const checks: Check[] = [
    {
      label: t("checks.persona.label"),
      done: personaEdited,
      hint: t("checks.persona.hint"),
      href: "/admin/identity",
    },
    {
      label: t("checks.brain.label"),
      done: hasOpenRouter,
      hint: t("checks.brain.hint"),
      href: "/admin/deploy",
    },
    ragCheck,
    {
      label: t("checks.project.label"),
      done: hasProjects,
      hint: t("checks.project.hint"),
      href: "/admin/knowledge/projects",
    },
    {
      label: t("checks.theme.label"),
      done: themeCustomized,
      hint: t("checks.theme.hint"),
      href: "/admin/appearance/theme",
    },
    {
      label: t("checks.content.label"),
      done: hasContent,
      hint: t("checks.content.hint", { dir: config.rag.contentDir }),
      href: "/admin/knowledge",
    },
  ];

  const completed = checks.filter((c) => c.done).length;
  const pct = Math.round((completed / checks.length) * 100);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("subtitle")}
        </p>
      </header>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle>{t("setupCompleteness")}</CardTitle>
              <CardDescription>
                {t("stepsDone", { completed, total: checks.length })}
              </CardDescription>
            </div>
            <div className="text-3xl font-bold tabular-nums">{pct}%</div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Progress value={pct} />
          <ul className="divide-y divide-border rounded-lg border border-border">
            {checks.map((c) => (
              <li key={c.label}>
                <Link
                  href={c.href}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/50"
                >
                  {c.done ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{c.label}</span>
                    {!c.done ? (
                      <span className="block text-xs text-muted-foreground">{c.hint}</span>
                    ) : null}
                  </span>
                  {c.done ? (
                    <Badge variant="secondary">{t("done")}</Badge>
                  ) : (
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card className="border-primary/30 bg-primary/[0.03]">
        <CardHeader>
          <CardTitle className="text-base">{t("growMemory.title")}</CardTitle>
          <CardDescription>
            {t("growMemory.description")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/interview">
              <Mic className="h-4 w-4" />
              {t("growMemory.startInterview")}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/knowledge">
              <Plus className="h-4 w-4" />
              {t("growMemory.addContext")}
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <QuickLink
          href="/welcome"
          title={t("quickLinks.wizard.title")}
          body={t("quickLinks.wizard.body")}
        />
        <QuickLink
          href="/admin/identity"
          title={t("quickLinks.identity.title")}
          body={t("quickLinks.identity.body")}
        />
        <QuickLink
          href="/admin/appearance/theme"
          title={t("quickLinks.theme.title")}
          body={t("quickLinks.theme.body")}
        />
        <QuickLink
          href="/admin/deploy"
          title={t("quickLinks.deploy.title")}
          body={t("quickLinks.deploy.body")}
        />
      </div>
    </div>
  );
}

function QuickLink({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link href={href} className="group">
      <Card className="h-full transition-colors group-hover:border-primary/50">
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            {title}
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </CardTitle>
          <CardDescription>{body}</CardDescription>
        </CardHeader>
      </Card>
    </Link>
  );
}
