"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Onboarding form primitives with ONE consistent control style shared across
 * single-line inputs and textareas — a subtle bordered, filled field that reads
 * as a proper form control. (The global <Input> is a rounded pill tuned for the
 * chat composer; mixing it with bordered <Textarea>s is what made the wizard
 * look inconsistent.) Keeping these local to onboarding avoids rippling a
 * restyle across the rest of the app.
 */

/** The shared control surface — reused by the theme picker's inline input too. */
export const fieldControlClass =
  "w-full min-w-0 rounded-lg border border-input bg-background text-sm text-foreground shadow-xs outline-none transition-[color,box-shadow,border-color] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50";

function FieldShell({
  id,
  label,
  hint,
  children,
}: {
  id?: string;
  label?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      {label ? <Label htmlFor={id}>{label}</Label> : null}
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function TextField({
  id,
  label,
  hint,
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
  disabled,
  autoFocus,
  className,
}: {
  id: string;
  label?: string;
  hint?: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}) {
  return (
    <FieldShell id={id} label={label} hint={hint}>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        disabled={disabled}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(fieldControlClass, "h-11 px-3.5 py-2", className)}
      />
    </FieldShell>
  );
}

export function TextAreaField({
  id,
  label,
  hint,
  value,
  onChange,
  placeholder,
  rows = 3,
  disabled,
  className,
}: {
  id: string;
  label?: string;
  hint?: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <FieldShell id={id} label={label} hint={hint}>
      <textarea
        id={id}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={cn(fieldControlClass, "resize-y px-3.5 py-2.5 leading-relaxed", className)}
      />
    </FieldShell>
  );
}

/**
 * Lightweight disclosure for optional / advanced fields. Borderless — a top
 * divider and a hover-able toggle row — so the step stays calm and the chevron
 * is the only affordance. Collapsed by default.
 */
export function CollapsibleSection({
  title,
  description,
  defaultOpen = false,
  children,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <div className="border-t border-border/50 pt-6">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="-mx-2 flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-start transition-colors hover:bg-muted/50"
      >
        <span className="space-y-0.5">
          <span className="block text-sm font-medium">{title}</span>
          {description ? (
            <span className="block text-xs text-muted-foreground">{description}</span>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      {open ? <div className="mt-5 space-y-5">{children}</div> : null}
    </div>
  );
}
