import { getTranslations } from "next-intl/server";

import { ChatSurface } from "@/components/chat/chat-surface";
import { config } from "@/lib/config";
import { DEFAULT_CONFIG } from "@/lib/config/schema";

/**
 * `/` — chat surface entry point (ChatGPT/Claude-style new-chat home).
 *
 * Server Component: reads `config` and passes only primitives down to the
 * client `<ChatSurface>` (never the config object itself — see SPEC §7).
 *
 * With `conversationId={null}` the surface renders the centered
 * "Hey, I'm {name}" landing with a pill composer. Once a visitor starts a
 * chat it persists to localStorage and the URL becomes `/c/<id>`.
 *
 * `?preview=1` (set when embedded as the admin Theme Studio preview iframe)
 * runs the chat ephemerally — no history persistence, no URL swap.
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const { persona } = config;
  const { preview } = await searchParams;
  const tHome = await getTranslations("home");
  const tChat = await getTranslations("chat");

  // Localize the hero subtitle + composer placeholder when the owner is still
  // on the English defaults; a customized value (their own voice) is kept as-is.
  const heroSubtitle =
    persona.heroSubtitle === DEFAULT_CONFIG.persona.heroSubtitle
      ? tHome("defaultHeroSubtitle")
      : persona.heroSubtitle;
  const composerPlaceholder = persona.composerPlaceholder || tChat("composer.placeholder");

  return (
    <ChatSurface
      conversationId={null}
      name={persona.name}
      avatar={persona.avatar}
      heroSubtitle={heroSubtitle}
      composerPlaceholder={composerPlaceholder}
      greeting={persona.greeting}
      preview={preview === "1"}
    />
  );
}
