"use client";

import * as React from "react";
import { Popover } from "radix-ui";
import { Drawer } from "vaul";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export type StepSwitcherItem = {
  id: string;
  label: string;
  icon: LucideIcon;
};

/**
 * Compact step navigator that replaces the full stepper rail. The trigger reads
 * "Step N of M · <current>"; opening it lists every step (done / current /
 * upcoming) so the owner can jump around. Popover on desktop, vaul sheet on
 * mobile — mirrors the ModelPicker pattern.
 */
export function StepSwitcher({
  steps,
  currentIndex,
  onJump,
}: {
  steps: StepSwitcherItem[];
  currentIndex: number;
  onJump: (id: string) => void;
}) {
  const t = useTranslations("onboarding");
  const isMobile = useIsMobile();
  const [open, setOpen] = React.useState(false);
  const current = steps[currentIndex] ?? steps[0];

  const pick = React.useCallback(
    (id: string) => {
      onJump(id);
      setOpen(false);
    },
    [onJump],
  );

  const trigger = (
    <button
      type="button"
      className="focus-visible:ring-ring/30 inline-flex items-center gap-2.5 rounded-full border border-border/70 bg-background px-3.5 py-1.5 outline-none transition-colors hover:bg-muted focus-visible:ring-3"
    >
      <span className="text-muted-foreground text-xs font-medium tabular-nums">
        {t("stepSwitcher.stepCount", { current: currentIndex + 1, total: steps.length })}
      </span>
      <span aria-hidden className="h-3.5 w-px bg-border" />
      <span className="text-sm font-medium">{current.label}</span>
      <ChevronDown className="text-muted-foreground size-4" aria-hidden />
    </button>
  );

  const list = (
    <ol className="flex flex-col gap-0.5">
      {steps.map((step, i) => {
        const isCurrent = i === currentIndex;
        const isDone = i < currentIndex;
        const Icon = step.icon;
        return (
          <li key={step.id}>
            <button
              type="button"
              onClick={() => pick(step.id)}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors",
                isCurrent
                  ? "bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                  isCurrent
                    ? "border-primary bg-primary text-primary-foreground"
                    : isDone
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-border bg-background text-muted-foreground",
                )}
              >
                {isDone ? (
                  <Check className="size-3.5" aria-hidden />
                ) : (
                  <Icon className="size-3.5" aria-hidden />
                )}
              </span>
              <span className={cn("flex-1 text-sm font-medium", isCurrent && "text-foreground")}>
                {step.label}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );

  if (isMobile) {
    return (
      <Drawer.Root open={open} onOpenChange={setOpen}>
        <Drawer.Trigger asChild>{trigger}</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <Drawer.Content className="bg-popover text-popover-foreground fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-3xl pb-[env(safe-area-inset-bottom)] shadow-xl outline-none">
            <div className="bg-muted-foreground/30 mx-auto mt-3 mb-1 h-1.5 w-10 shrink-0 rounded-full" />
            <Drawer.Title className="px-4 pt-1 pb-2 text-sm font-medium">{t("stepSwitcher.title")}</Drawer.Title>
            <Drawer.Description className="sr-only">
              {t("stepSwitcher.description")}
            </Drawer.Description>
            <div className="p-2">{list}</div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="bg-popover text-popover-foreground data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 z-50 w-64 rounded-2xl p-2 shadow-xl ring-1 ring-border/60 outline-none"
        >
          {list}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export default StepSwitcher;
