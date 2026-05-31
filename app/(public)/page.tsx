import { ChatSurface } from "@/components/chat/chat-surface";
import { config } from "@/lib/config";

/**
 * `/` — chat surface entry point (ChatGPT/Claude-style new-chat home).
 *
 * Server Component: reads `config` and passes only primitives down to the
 * client `<ChatSurface>` (never the config object itself — see SPEC §7).
 *
 * With `conversationId={null}` the surface renders the centered
 * "Hey, I'm {name}" landing with a pill composer. Once a visitor starts a
 * chat it persists to localStorage and the URL becomes `/c/<id>`.
 */
export default function HomePage() {
  const { persona } = config;
  return (
    <ChatSurface
      conversationId={null}
      name={persona.name}
      avatar={persona.avatar}
      heroSubtitle={persona.heroSubtitle}
      composerPlaceholder={persona.composerPlaceholder}
      greeting={persona.greeting}
    />
  );
}
