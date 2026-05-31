import type { Metadata } from "next";

import { ChatSurface } from "@/components/chat/chat-surface";
import { config } from "@/lib/config";

/**
 * `/c/[id]` — ChatGPT-style vanity URL for a specific conversation.
 *
 * Conversations are stored client-side (localStorage); the surface hydrates
 * the matching transcript by id. These URLs reflect per-visitor local content,
 * so we keep them out of search indexes with `noindex, nofollow`.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { persona } = config;
  return (
    <ChatSurface
      conversationId={id}
      name={persona.name}
      avatar={persona.avatar}
      heroSubtitle={persona.heroSubtitle}
      composerPlaceholder={persona.composerPlaceholder}
      greeting={persona.greeting}
    />
  );
}
