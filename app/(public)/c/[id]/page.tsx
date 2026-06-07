import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ChatSurface } from "@/components/chat/chat-surface";
import { config } from "@/lib/config";
import {
  isDefaultComposerPlaceholder,
  isDefaultHeroSubtitle,
} from "@/lib/config/persona-copy";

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
  const tHome = await getTranslations("home");
  const tChat = await getTranslations("chat");

  // Same default→localized swap as the home page, so a shared conversation URL
  // shows the visitor's-language placeholder/subtitle (custom copy kept as-is).
  const heroSubtitle = isDefaultHeroSubtitle(persona.heroSubtitle)
    ? tHome("defaultHeroSubtitle")
    : persona.heroSubtitle;
  const composerPlaceholder = isDefaultComposerPlaceholder(persona.composerPlaceholder)
    ? tChat("composer.placeholder")
    : persona.composerPlaceholder;

  return (
    <ChatSurface
      conversationId={id}
      name={persona.name}
      avatar={persona.avatar}
      heroSubtitle={heroSubtitle}
      composerPlaceholder={composerPlaceholder}
      greeting={persona.greeting}
    />
  );
}
