"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

/**
 * A Card whose body collapses behind its header — progressive disclosure for
 * long settings pages. Inputs inside stay controlled by the parent, so toggling
 * open/closed never loses edits. The header is a real <button> for keyboard
 * access and exposes `aria-expanded`.
 */
export function CollapsibleSection({
  title,
  description,
  defaultOpen = false,
  action,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  defaultOpen?: boolean;
  /** Optional control rendered in the header, beside the chevron. It sits
   *  outside the toggle <button> so it can be interactive (e.g. a tooltip). */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <Card>
      <CardHeader className="flex-row items-center gap-3 p-0">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="hover:bg-accent/40 focus-visible:ring-ring/40 flex flex-1 cursor-pointer items-center justify-between gap-3 rounded-t-xl px-6 py-6 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset"
        >
          <span className="flex flex-col gap-1.5">
            <span className="font-semibold leading-none tracking-tight">{title}</span>
            {description ? (
              <span className="text-muted-foreground text-sm">{description}</span>
            ) : null}
          </span>
          <ChevronDown
            aria-hidden
            className={cn(
              "text-muted-foreground size-5 shrink-0 transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        </button>
        {action ? <div className="pe-6">{action}</div> : null}
      </CardHeader>
      {open ? <CardContent>{children}</CardContent> : null}
    </Card>
  );
}
