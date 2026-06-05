import type { Metadata } from "next";

import { ProjectChat } from "@/components/chat/project-chat";
import { config } from "@/lib/config";
import { listProjectFiles } from "@/lib/rag/corpus-helpers";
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
  // The project's prose doc grounds the chat and doubles as the "README" source;
  // any project-<slug>-*.md uploads surface as individual "file" sources. (The
  // file list is read at render time — files uploaded mid-render show on the
  // next visit; eventual consistency is fine here.)
  const [readme, names] = await Promise.all([
    readCorpusFile(`project-${slug}.md`).catch(() => null),
    listProjectFiles(slug).catch(() => []),
  ]);
  // Read each upload's text so its Source preview renders the content (like the
  // README); binaries (PDF) read as null and fall back to a note in the sheet.
  const files = await Promise.all(
    names.map(async (name) => ({ name, text: await readCorpusFile(name).catch(() => null) })),
  );
  return <ProjectChat slug={slug} conversationId={null} readme={readme} files={files} />;
}
