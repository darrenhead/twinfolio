"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Maximize2, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { nextProjectSlug } from "@/lib/projects/slug";
import { Button } from "@/components/ui/button";
import { type UploadAccept } from "@/lib/rag/corpus-formats";
import { useConfigEditor } from "@/app/admin/_lib";
import { CorpusAddMenu } from "@/components/admin/corpus-add-menu";

const TABS = [
  { href: "/admin/knowledge", labelKey: "tabs.documents" },
  { href: "/admin/knowledge/projects", labelKey: "tabs.projects" },
] as const;

// One config editor for the Projects tab, shared via context: the header "Add"
// (which appends a project) and the ProjectsPanel list + SaveBar all read it, so
// they never race. Documents uses a self-contained corpus Add (no config), so
// the editor simply goes unused there.
type Editor = ReturnType<typeof useConfigEditor>;
const KnowledgeEditorContext = createContext<Editor | null>(null);

export function useKnowledgeEditor(): Editor {
  const ctx = useContext(KnowledgeEditorContext);
  if (!ctx) throw new Error("useKnowledgeEditor must be used within the Knowledge tab shell");
  return ctx;
}

/**
 * Knowledge chrome: title, the Documents/Projects tab bar, and the header
 * actions — "Explore" (the full-screen map) + a context-aware "Add" (corpus on
 * Documents, project on Projects). The map / doc editor render chrome-free.
 */
export function KnowledgeChrome({
  canWrite,
  upload,
  hasData,
  children,
}: {
  canWrite: boolean;
  upload: UploadAccept;
  hasData: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const onTab = pathname === "/admin/knowledge" || pathname === "/admin/knowledge/projects";
  if (!onTab) return <>{children}</>;
  return (
    <KnowledgeTabShell pathname={pathname} canWrite={canWrite} upload={upload} hasData={hasData}>
      {children}
    </KnowledgeTabShell>
  );
}

function KnowledgeTabShell({
  pathname,
  canWrite,
  upload,
  hasData,
  children,
}: {
  pathname: string;
  canWrite: boolean;
  upload: UploadAccept;
  hasData: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("adminKnowledge");
  const router = useRouter();
  const editor = useConfigEditor();
  const onDocuments = pathname === "/admin/knowledge";
  const onProjects = pathname === "/admin/knowledge/projects";

  const addProject = useCallback(() => {
    const cfg = editor.config;
    if (!cfg) return;
    // `project-N` by count, bumped past any existing slug so a prior delete
    // can't make the new project collide with (and shadow) an existing one.
    const slug = nextProjectSlug(cfg.projects.map((p) => p.slug));
    const next = {
      ...cfg,
      projects: [...cfg.projects, { slug, name: "", description: "", tags: [] }],
    };
    // Persist before navigating: the detail editor (and its server route) read
    // the on-disk config via a fresh useConfigEditor, so the new project must be
    // saved first or the detail page 404s. Drop into its detail on success.
    void editor.save(next).then((ok) => {
      if (ok) router.push(`/admin/knowledge/projects/${slug}`);
    });
  }, [editor, router]);

  return (
    <KnowledgeEditorContext.Provider value={editor}>
      <div className="space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
            <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
              {t("subtitle")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {hasData ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/knowledge/map">
                  <Maximize2 className="size-4" aria-hidden />
                  {t("explore")}
                </Link>
              </Button>
            ) : null}
            {onDocuments && canWrite ? <CorpusAddMenu upload={upload} /> : null}
            {onProjects ? (
              <Button type="button" size="sm" onClick={addProject} disabled={!editor.config}>
                <Plus className="size-4" aria-hidden />
                {t("add")}
              </Button>
            ) : null}
          </div>
        </header>

        <nav className="border-border flex gap-1 border-b" aria-label={t("sectionsNav")}>
          {TABS.map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t(tab.labelKey)}
              </Link>
            );
          })}
        </nav>

        {children}
      </div>
    </KnowledgeEditorContext.Provider>
  );
}
