import Link from "next/link";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

import { ChatSurface } from "@/components/chat/chat-surface";
import { ProjectHero } from "@/components/projects/project-hero";
import { ProjectSources } from "@/components/projects/project-sources";
import type { ProjectFile } from "@/lib/projects/sources";
import { config } from "@/lib/config";
import type { Project } from "@/lib/types";

/** Starter questions for a project chat, derived from its case study + tags. */
function suggestedPrompts(
  project: Project,
  t: ReturnType<typeof useTranslations>,
): string[] {
  const cs = project.caseStudy;
  return [
    cs?.problem ? t("prompts.problem") : null,
    cs?.approach ? t("prompts.approach") : null,
    cs?.outcome ? t("prompts.outcome") : null,
    project.tags.length ? t("prompts.techStack") : null,
    cs?.learning ? t("prompts.learning") : null,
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
  readme = null,
  files = [],
}: {
  slug: string;
  conversationId: string | null;
  /** The project's `project-<slug>.md` corpus prose, surfaced as a "README" source. */
  readme?: string | null;
  /** Uploaded `project-<slug>-*` files (name + text), surfaced as "file" sources. */
  files?: ProjectFile[];
}) {
  const t = useTranslations("chat");
  const project = config.projects.find((p) => p.slug === slug);
  if (!project) notFound();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
        <Link
          href="/projects"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={1.75} className="size-4" />
          {t("allProjects")}
        </Link>
      </div>

      <ChatSurface
        key={conversationId ?? `new-${slug}`}
        conversationId={conversationId}
        name={config.persona.name}
        avatar=""
        heroSubtitle={project.description}
        composerPlaceholder={t("newChatIn", { name: project.name })}
        greeting=""
        projectSlug={project.slug}
        projectName={project.name}
        projectTagline={project.description}
        suggestedPrompts={suggestedPrompts(project, t)}
        hero={<ProjectHero project={project} />}
        emptyLayout="page"
        belowComposer={<ProjectSources project={project} readme={readme} files={files} />}
      />
    </div>
  );
}
