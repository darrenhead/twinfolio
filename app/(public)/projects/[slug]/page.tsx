import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  ArrowUpRight01Icon,
  GithubIcon,
} from "@hugeicons/core-free-icons";

import { config } from "@/lib/config";
import type { Project } from "@/lib/types";

type Params = { slug: string };

/** Pre-render every project detail page at build time. */
export function generateStaticParams(): Params[] {
  return config.projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = config.projects.find((p) => p.slug === slug);
  if (!project) return { title: "Project" };
  return {
    title: `${project.name} · Projects`,
    description: project.description || `About ${project.name}.`,
  };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const project = config.projects.find((p) => p.slug === slug);
  if (!project) notFound();

  return (
    <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6 sm:py-16">
      <nav aria-label="Breadcrumb">
        <Link
          href="/projects"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
        >
          <HugeiconsIcon
            icon={ArrowLeft01Icon}
            strokeWidth={1.75}
            className="size-4"
          />
          All projects
        </Link>
      </nav>

      <ProjectHero project={project} />

      {project.caseStudy ? <CaseStudy caseStudy={project.caseStudy} /> : null}
    </main>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

function ProjectHero({ project }: { project: Project }) {
  const { name, description, tags, links, year, iconPath, status } = project;
  return (
    <header className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        {iconPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={iconPath}
            alt=""
            aria-hidden
            width={56}
            height={56}
            className="size-14 shrink-0 rounded-xl object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="bg-primary/10 text-primary ring-primary/15 flex size-14 shrink-0 items-center justify-center rounded-xl text-lg font-semibold ring-1"
          >
            {initials(name)}
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {name}
          </h1>
          <div className="text-muted-foreground/80 flex items-center gap-2 text-sm">
            {year ? <span className="tabular-nums">{year}</span> : null}
            {year && status ? <span aria-hidden>·</span> : null}
            {status ? <span className="capitalize">{status}</span> : null}
          </div>
        </div>
      </div>

      <p className="text-muted-foreground text-base leading-relaxed sm:text-lg">
        {description}
      </p>

      {tags.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
          {tags.map((tag) => (
            <li
              key={tag}
              className="bg-accent text-accent-foreground rounded-full px-2.5 py-0.5 text-xs"
            >
              {tag}
            </li>
          ))}
        </ul>
      ) : null}

      {links?.live || links?.repo ? (
        <div className="flex flex-wrap items-center gap-2">
          {links?.live ? (
            <a
              href={links.live}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors"
            >
              Visit live
              <HugeiconsIcon
                icon={ArrowUpRight01Icon}
                strokeWidth={1.75}
                className="size-4"
              />
            </a>
          ) : null}
          {links?.repo ? (
            <a
              href={links.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="border-border bg-background hover:bg-muted inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors"
            >
              <HugeiconsIcon
                icon={GithubIcon}
                strokeWidth={1.75}
                className="size-4"
              />
              Code
            </a>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}

function CaseStudy({
  caseStudy,
}: {
  caseStudy: NonNullable<Project["caseStudy"]>;
}) {
  const sections: Array<{ label: string; body: string | undefined }> = [
    { label: "Problem", body: caseStudy.problem },
    { label: "Approach", body: caseStudy.approach },
    { label: "Outcome", body: caseStudy.outcome },
    { label: "What I learned", body: caseStudy.learning },
  ];

  return (
    <section aria-label="Case study" className="flex flex-col gap-8 border-t pt-8">
      {sections
        .filter((s): s is { label: string; body: string } => Boolean(s.body))
        .map((section) => (
          <div key={section.label} className="flex flex-col gap-2">
            <h2 className="font-heading text-xl font-semibold tracking-tight">
              {section.label}
            </h2>
            <p className="text-muted-foreground text-base leading-relaxed">
              {section.body}
            </p>
          </div>
        ))}
    </section>
  );
}
