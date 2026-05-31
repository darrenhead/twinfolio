import type { Metadata } from "next";
import { config } from "@/lib/config";
import { UsageActivity } from "@/components/layout/usage-activity";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Usage",
  description: "Chat usage limits for this site.",
};

function fmt(n: number): string {
  return n.toLocaleString("en-US");
}

/**
 * /usage — explains the chat limits and shows the visitor's local activity.
 * The caps protect the owner's own AI budget; they're enforced server-side in
 * the chat route. The per-device activity panel is a client island.
 */
export default function UsagePage() {
  const { caps, enabled, limitMessage } = config.usage;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 py-10 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-3">
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">Usage</h1>
        <p className="text-muted-foreground max-w-2xl text-base sm:text-lg">
          This chat runs on the owner&apos;s own AI budget. To keep it free and available, there are
          gentle daily limits — here&apos;s how they work and what you&apos;ve used.
        </p>
      </header>

      <UsageActivity perVisitorDailyTurns={caps.perVisitorDailyTurns} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daily limits</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          {!enabled ? (
            <p className="text-muted-foreground">Usage limiting is currently disabled for this site.</p>
          ) : (
            <ul className="divide-border divide-y">
              <li className="flex items-center justify-between py-2.5">
                <span className="text-muted-foreground">Per visitor · messages / day</span>
                <span className="font-medium tabular-nums">{fmt(caps.perVisitorDailyTurns)}</span>
              </li>
              <li className="flex items-center justify-between py-2.5">
                <span className="text-muted-foreground">Site-wide · messages / day</span>
                <span className="font-medium tabular-nums">{fmt(caps.siteDailyTurns)}</span>
              </li>
              <li className="flex items-center justify-between py-2.5">
                <span className="text-muted-foreground">Site-wide · tokens / day</span>
                <span className="font-medium tabular-nums">{fmt(caps.siteDailyTokens)}</span>
              </li>
            </ul>
          )}
          <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-2.5 text-xs">
            When the budget is spent: <span className="text-foreground">“{limitMessage}”</span>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
