import Link from "next/link";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { CheckCircle2, Circle, ArrowRight, Mic, Plus } from "lucide-react";
import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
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

function contentHasFiles(dir: string): boolean {
  try {
    const entries = readdirSync(join(process.cwd(), dir), { withFileTypes: true });
    return entries.some((e) => e.isFile() && /\.(md|mdx|txt|pdf)$/i.test(e.name));
  } catch {
    return false;
  }
}

export default function AdminDashboardPage() {
  const personaEdited =
    config.persona.name !== "Your Name" && config.persona.name !== "Alex Rivers";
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

  const checks: Check[] = [
    {
      label: "Persona written",
      done: personaEdited,
      hint: "Replace the demo name/role/bio with yours.",
      href: "/admin/identity",
    },
    {
      label: "Chat brain connected (OPENROUTER_API_KEY)",
      done: hasOpenRouter,
      hint: "Add an OpenRouter key so chat leaves demo mode.",
      href: "/admin/deploy",
    },
    {
      label: "RAG configured (Gemini key + store name)",
      done: hasGemini && hasStoreName,
      hint: hasGemini
        ? "Run npm run provision-store, then set GEMINI_FILE_SEARCH_STORE_NAME."
        : "Add a Gemini key, then provision a File Search store.",
      href: "/admin/knowledge",
    },
    {
      label: "At least one project",
      done: hasProjects,
      hint: "Showcase work in your portfolio grid.",
      href: "/admin/knowledge?tab=projects",
    },
    {
      label: "Theme customized",
      done: themeCustomized,
      hint: "Make it yours in the Theme Studio.",
      href: "/admin/appearance/theme",
    },
    {
      label: "Knowledge has content",
      done: hasContent,
      hint: `Drop markdown/pdf/txt into ${config.rag.contentDir}/.`,
      href: "/admin/knowledge",
    },
  ];

  const completed = checks.filter((c) => c.done).length;
  const pct = Math.round((completed / checks.length) * 100);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your twin&apos;s control room. Work through the checklist to go from demo to deployed.
        </p>
      </header>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle>Setup completeness</CardTitle>
              <CardDescription>
                {completed} of {checks.length} steps done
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
                    <Badge variant="secondary">Done</Badge>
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
          <CardTitle className="text-base">Grow your twin&apos;s memory</CardTitle>
          <CardDescription>
            The more your twin knows about you and your work, the better it speaks on your behalf.
            Add context any time — talk it through in an interview, or drop in notes and files.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/interview">
              <Mic className="h-4 w-4" />
              Start an interview
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/knowledge">
              <Plus className="h-4 w-4" />
              Add context
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <QuickLink
          href="/welcome"
          title="First-run wizard"
          body="A guided, resumable walkthrough of every step above."
        />
        <QuickLink
          href="/admin/identity"
          title="Edit your identity"
          body="Name, role, bio, positioning, and guardrails."
        />
        <QuickLink
          href="/admin/appearance/theme"
          title="Theme Studio"
          body="Colors, radius, fonts, and shadows — live preview."
        />
        <QuickLink
          href="/admin/deploy"
          title="Deploy"
          body="Preflight checklist and Vercel deploy steps."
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
