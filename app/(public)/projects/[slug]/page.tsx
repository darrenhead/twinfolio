import type { Metadata } from "next";

import { ProjectChat } from "@/components/chat/project-chat";
import { config } from "@/lib/config";
import { readCorpusFile } from "@/lib/rag/corpus-store";

export const runtime = "nodejs";

type Params = { slug: string };

/** Pre-render a static shell for every project chat. */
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
    description: project.description || `Chat about ${project.name}.`,
  };
}

/** `/projects/[slug]` — the project landing: rich header + chat + sources. */
export default async function ProjectChatPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  // The project's prose doc grounds the chat and doubles as the "README" source.
  const readme = await readCorpusFile(`project-${slug}.md`).catch(() => null);
  return <ProjectChat slug={slug} conversationId={null} readme={readme} />;
}
