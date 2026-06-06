import type { Metadata } from "next";
import { useTranslations } from "next-intl";

import { config } from "@/lib/config";
import { UsagePanel } from "@/components/usage/usage-panel";

export const metadata: Metadata = {
  title: "Usage",
  description: "Chat usage limits for this site, and your local activity.",
};

/**
 * /usage — explains the chat limits and shows the visitor's local activity.
 * The caps protect the owner's own AI budget; they're enforced server-side in
 * the chat route. The activity + budget visuals are a client island
 * (<UsagePanel>) because the per-device counts live in localStorage.
 *
 * Server component: reads server-only `config` and passes plain values to the
 * client panel as props (config must never be imported client-side).
 */
export default function UsagePage() {
  const t = useTranslations("usage");
  const { caps, enabled, limitMessage } = config.usage;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6 sm:py-16">
      <header className="space-y-3">
        <h1 className="font-heading text-foreground text-3xl font-medium tracking-tight sm:text-4xl">
          {t("page.heading")}
        </h1>
        <p className="text-muted-foreground max-w-prose text-sm sm:text-base">
          {t("page.intro")}
        </p>
      </header>

      <UsagePanel
        caps={{
          perVisitorDailyTurns: caps.perVisitorDailyTurns,
          siteDailyTurns: caps.siteDailyTurns,
          siteDailyTokens: caps.siteDailyTokens,
        }}
        enabled={enabled}
        limitMessage={limitMessage}
      />
    </main>
  );
}
