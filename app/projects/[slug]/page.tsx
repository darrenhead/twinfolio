import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Github } from "lucide-react";
import { config } from "@/lib/config";
import type { Project } from "@/lib/types";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { Badge } from "@/components/ui/badge";

type Params = { slug: string };

function findProject(slug: string): Project | undefined {
  return config.projects.find((p) => p.slug === slug);
}

export function generateStaticParams(): Params[] {
  return config.projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = findProject(slug);
  if (!project) return { title: "Project not found" };
  return { title: project.name, description: project.description };
}

const statusLabels: Record<NonNullable<Project["status"]>, string> = {
  live: "Live",
  archived: "Archived",
  wip: "In progress",
};

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const project = findProject(slug);
  if (!project) notFound();

  const { site } = config;
  const links = project.links;

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader siteName={site.name} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          All projects
        </Link>

        <header className="mt-6">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
            {project.year ? (
              <span className="text-sm text-muted-foreground">{project.year}</span>
            ) : null}
            {project.status ? (
              <Badge variant="outline">{statusLabels[project.status]}</Badge>
            ) : null}
          </div>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {project.description}
          </p>

          {project.tags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {project.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </div>
          ) : null}

          {links && (links.live || links.repo) ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {links.live ? (
                <Link
                  href={links.live}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-sm shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <ExternalLink className="size-4" />
                  Visit
                </Link>
              ) : null}
              {links.repo ? (
                <Link
                  href={links.repo}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-sm shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <Github className="size-4" />
                  Source
                </Link>
              ) : null}
            </div>
          ) : null}
        </header>

        {project.caseStudy ? (
          <div className="mt-10 space-y-8">
            <CaseStudySection title="Problem" body={project.caseStudy.problem} />
            <CaseStudySection title="Approach" body={project.caseStudy.approach} />
            <CaseStudySection title="Outcome" body={project.caseStudy.outcome} />
            {project.caseStudy.learning ? (
              <CaseStudySection title="What I learned" body={project.caseStudy.learning} />
            ) : null}
          </div>
        ) : null}
      </main>

      <SiteFooter siteName={site.name} poweredBy={site.poweredBy} />
    </div>
  );
}

function CaseStudySection({ title, body }: { title: string; body: string }) {
  return (
    <section>
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-foreground">
        {body}
      </p>
    </section>
  );
}
