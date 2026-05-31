import type { Metadata } from "next";
import { config } from "@/lib/config";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { ProjectCard } from "@/components/site/project-card";

export const metadata: Metadata = {
  title: "Projects",
};

export default function ProjectsPage() {
  const { site, projects } = config;
  const sorted = [...projects].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader siteName={site.name} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <header className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Things I&apos;ve built, in reverse chronological order.
          </p>
        </header>

        {sorted.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sorted.map((project) => (
              <ProjectCard key={project.slug} project={project} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
            <p className="text-sm text-muted-foreground">
              No projects yet. Add them under <code className="rounded bg-muted px-1 py-0.5">projects</code>{" "}
              in <code className="rounded bg-muted px-1 py-0.5">twinfolio.json</code>.
            </p>
          </div>
        )}
      </main>

      <SiteFooter siteName={site.name} poweredBy={site.poweredBy} />
    </div>
  );
}
