import { notFound } from "next/navigation";

import { config } from "@/lib/config";
import { readCorpusFile } from "@/lib/rag/corpus-store";
import { listProjectFiles } from "@/lib/rag/corpus-helpers";
import { ProjectDetailEditor } from "@/components/admin/project-detail-editor";

export const runtime = "nodejs";

/**
 * Full-page editor for one portfolio project (Knowledge → Projects → detail).
 * NOT a tab route, so KnowledgeChrome renders no tab bar — the admin shell still
 * provides the sidebar + header, like the corpus doc editor.
 *
 * `slugLocked` is computed server-side: a project's URL is frozen once it has
 * attached content (a README `project-<slug>.md` or any uploaded file), so its
 * sources don't orphan. Both probes degrade to "no content" on failure.
 */
export default async function KnowledgeProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!config.projects.some((p) => p.slug === slug)) notFound();

  const [readme, files] = await Promise.all([
    readCorpusFile(`project-${slug}.md`).catch(() => null),
    listProjectFiles(slug).catch(() => [] as string[]),
  ]);
  const slugLocked = readme != null || files.length > 0;

  return <ProjectDetailEditor slug={slug} slugLocked={slugLocked} />;
}
