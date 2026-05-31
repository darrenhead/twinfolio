"use client";

import { useConversations } from "@/lib/conversations/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Count user-authored turns in a conversation. */
function userTurns(messages: { role: string }[]): number {
  return messages.filter((m) => m.role === "user").length;
}

/**
 * Local activity panel for /usage. Reads the visitor's own conversations from
 * localStorage — this is the device-local view; the owner-budget caps are
 * enforced server-side in the chat route.
 */
export function UsageActivity({ perVisitorDailyTurns }: { perVisitorDailyTurns: number }) {
  const conversations = useConversations();
  const today = startOfToday();

  const totalTurns = conversations.reduce((n, c) => n + userTurns(c.messages), 0);
  const turnsToday = conversations
    .filter((c) => c.updatedAt >= today)
    .reduce((n, c) => n + userTurns(c.messages), 0);

  const pct = perVisitorDailyTurns > 0 ? Math.min(100, (turnsToday / perVisitorDailyTurns) * 100) : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Your activity (this device)</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">Messages sent today</span>
            <span className="font-medium tabular-nums">
              {turnsToday} / {perVisitorDailyTurns}
            </span>
          </div>
          <Progress value={pct} />
        </div>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex flex-col">
            <span className="text-2xl font-semibold tabular-nums">{conversations.length}</span>
            <span className="text-muted-foreground">Conversations</span>
          </div>
          <div className="flex flex-col">
            <span className="text-2xl font-semibold tabular-nums">{totalTurns}</span>
            <span className="text-muted-foreground">Total messages</span>
          </div>
        </div>
        <p className="text-muted-foreground text-xs">
          Conversations are stored only in this browser (localStorage) — clearing your site data
          resets them.
        </p>
      </CardContent>
    </Card>
  );
}
