import Link from "next/link";
import { notFound } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  ArrowUpRight01Icon,
  GithubIcon,
} from "@hugeicons/core-free-icons";

import { ChatSurface } from "@/components/chat/chat-surface";
import { config } from "@/lib/config";
import type { Project } from "@/lib/types";

/** Starter questions for a project chat, derived from its case study + tags. */
function suggestedPrompts(project: Project): string[] {
  const cs = project.caseStudy;
  return [
    cs?.problem ? "What problem did this solve?" : null,
    cs?.approach ? "How did you build it?" : null,
    cs?.outcome ? "What was the outcome?" : null,
    project.tags.length ? "What's the tech stack?" : null,
    cs?.learning ? "What did you learn?" : null,
  ].filter((p): p is string => Boolean(p));
}

/**
 * Chat-first project surface. The project becomes a portfolio chat grounded in
 * its case study (the /api/chat route prepends a project preamble when it gets
 * the slug). Used by both /projects/[slug] (new chat) and /projects/[slug]/c/[id].
 */
export function ProjectChat({
  slug,
  conversationId,
}: {
  slug: string;
  conversationId: string | null;
}) {
  const project = config.projects.find((p) => p.slug === slug);
  if (!project) notFound();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 px-3 py-2.5 sm:px-4">
        <Link
          href="/projects"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={1.75} className="size-4" />
          All projects
        </Link>
        <div className="flex items-center gap-1.5">
          {project.links?.live ? (
            <a
              href={project.links.live}
              target="_blank"
              rel="noopener noreferrer"
              className="border-border hover:bg-muted inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
            >
              Live
              <HugeiconsIcon icon={ArrowUpRight01Icon} strokeWidth={1.75} className="size-3.5" />
            </a>
          ) : null}
          {project.links?.repo ? (
            <a
              href={project.links.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="border-border hover:bg-muted inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
            >
              <HugeiconsIcon icon={GithubIcon} strokeWidth={1.75} className="size-3.5" />
              Code
            </a>
          ) : null}
        </div>
      </div>

      <ChatSurface
        key={conversationId ?? `new-${slug}`}
        conversationId={conversationId}
        name={config.persona.name}
        avatar=""
        heroSubtitle={project.description}
        composerPlaceholder={`Ask about ${project.name}…`}
        greeting=""
        projectSlug={project.slug}
        projectName={project.name}
        projectTagline={project.description}
        suggestedPrompts={suggestedPrompts(project)}
      />
    </div>
  );
}
