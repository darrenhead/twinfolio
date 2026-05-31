import type { Metadata } from "next";

import { ProjectChat } from "@/components/chat/project-chat";

export const metadata: Metadata = {
  // Per-conversation pages aren't indexable.
  robots: { index: false, follow: false },
};

type Params = { slug: string; id: string };

/** `/projects/[slug]/c/[id]` — a specific project-scoped conversation. */
export default async function ProjectConversationPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug, id } = await params;
  return <ProjectChat slug={slug} conversationId={id} />;
}
