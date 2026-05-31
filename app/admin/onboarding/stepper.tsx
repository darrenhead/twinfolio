"use client";

import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type Step = {
  id: string;
  title: string;
  href: string;
  done: boolean;
  summary: string;
  todo: string;
};

export function OnboardingStepper({ steps, initial }: { steps: Step[]; initial: string }) {
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <Tabs defaultValue={initial} className="space-y-4">
      <div className="text-sm text-muted-foreground">
        {doneCount} of {steps.length} steps complete
      </div>

      <TabsList className="flex h-auto flex-wrap gap-1">
        {steps.map((s, i) => (
          <TabsTrigger key={s.id} value={s.id} className="gap-1.5">
            {s.done ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
            ) : (
              <span className="text-xs tabular-nums text-muted-foreground">{i + 1}</span>
            )}
            {s.title}
          </TabsTrigger>
        ))}
      </TabsList>

      {steps.map((s) => (
        <TabsContent key={s.id} value={s.id}>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {s.title}
                {s.done ? (
                  <Badge variant="secondary">Done</Badge>
                ) : (
                  <Badge variant="outline">To do</Badge>
                )}
              </CardTitle>
              <CardDescription>{s.summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                className={cn(
                  "flex items-start gap-2 rounded-md border px-3 py-2 text-sm",
                  s.done
                    ? "border-green-600/30 bg-green-600/5 text-foreground"
                    : "border-border bg-muted/40 text-muted-foreground",
                )}
              >
                {s.done ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{s.done ? "This step looks complete — revisit anytime." : s.todo}</span>
              </div>
              <Link
                href={s.href}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
              >
                Open {s.title}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </CardContent>
          </Card>
        </TabsContent>
      ))}
    </Tabs>
  );
}
