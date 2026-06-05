"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
  children,
}: {
  title: string;
  description?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="hover:bg-accent/40 focus-visible:ring-ring/40 w-full cursor-pointer rounded-t-xl text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset"
      >
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <CardTitle>{title}</CardTitle>
            {description ? <CardDescription>{description}</CardDescription> : null}
          </div>
          <ChevronDown
            aria-hidden
            className={cn(
              "text-muted-foreground size-5 shrink-0 transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        </CardHeader>
      </button>
      {open ? <CardContent>{children}</CardContent> : null}
    </Card>
  );
}
