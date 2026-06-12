import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ChatSurface } from "@/components/chat/chat-surface";
import { isAdminCookie, ADMIN_COOKIE_NAME } from "@/lib/auth/admin";
import { config } from "@/lib/config";
import { isUnconfigured } from "@/lib/config/is-default";
import {
  isDefaultComposerPlaceholder,
  isDefaultHeroSubtitle,
} from "@/lib/config/persona-copy";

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

  // Fresh clone, no skip recorded → send the OWNER into the onboarding wizard.
  // Only affects "/" (this route), exactly where the welcome nudge belongs.
  // Gated on admin capability (local dev, or a valid tw_admin cookie): on a
  // deployed-but-unconfigured site /welcome renders a lock screen, so steering
  // ordinary visitors there would trap them — they get the demo site instead.
  // Skip when embedded as the admin Theme Studio preview (?preview=1) so that
  // iframe still renders the chat surface, not the wizard.
  const cookieStore = await cookies();
  const adminCapable = isAdminCookie(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!preview && adminCapable && isUnconfigured(config) && !cookieStore.has("tw_welcomed")) {
    redirect("/welcome");
  }

  const tHome = await getTranslations("home");
  const tChat = await getTranslations("chat");

  // Localize the hero subtitle + composer placeholder when the owner is still
  // on a shipped default (or left it blank); a customized value (their own
  // voice) is kept as-is so it never gets machine-swapped per locale.
  const heroSubtitle = isDefaultHeroSubtitle(persona.heroSubtitle)
    ? tHome("defaultHeroSubtitle")
    : persona.heroSubtitle;
  const composerPlaceholder = isDefaultComposerPlaceholder(persona.composerPlaceholder)
    ? tChat("composer.placeholder")
    : persona.composerPlaceholder;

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
