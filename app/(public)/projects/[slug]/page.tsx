import type { Metadata } from "next";

import { ProjectChat } from "@/components/chat/project-chat";
import { config } from "@/lib/config";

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

/** `/projects/[slug]` — a fresh project-scoped chat (chat-first portfolio). */
export default async function ProjectChatPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  return <ProjectChat slug={slug} conversationId={null} />;
}
