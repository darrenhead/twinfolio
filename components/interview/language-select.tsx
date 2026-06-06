"use client";

import * as React from "react";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { INTERVIEW_LANGUAGES } from "@/lib/interview/languages";

// Radix Select reserves "" for the empty/placeholder state, so the English
// entry (code "") rides as this sentinel inside the Select and is mapped back
// on the way out. The vaul list uses the real codes directly.
const EN = "en";
const toItem = (code: string) => code || EN;
const fromItem = (value: string) => (value === EN ? "" : value);

function labelForCode(code: string): string {
  return INTERVIEW_LANGUAGES.find((l) => l.code === code)?.label ?? "English";
}

type LanguageSelectProps = {
  /** Selected BCP-47 code ("" = English / model default). */
  value: string;
  onValueChange: (code: string) => void;
  id?: string;
  size?: "sm" | "default";
  /** Extra classes for the trigger (both desktop + mobile). */
  triggerClassName?: string;
  /** Accessible label / mobile sheet title. */
  label?: string;
  disabled?: boolean;
};

/**
 * Language picker for the self-interview. On desktop it's a shadcn (Radix)
 * Select; on touch/mobile it's a vaul bottom sheet — same value in/out, so
 * callers don't care which surface rendered. One control, two ergonomics.
 */
export function LanguageSelect({
  value,
  onValueChange,
  id,
  size = "default",
  triggerClassName,
  label,
  disabled,
}: LanguageSelectProps) {
  const t = useTranslations("interview");
  const [open, setOpen] = React.useState(false);
  const resolvedLabel = label ?? t("languageSelect.label");
  const current = labelForCode(value);

  return (
    <>
      {/* Desktop / pointer: native-feeling Radix Select */}
      <div className="hidden md:contents">
        <Select
          value={toItem(value)}
          onValueChange={(v) => onValueChange(fromItem(v))}
          disabled={disabled}
        >
          <SelectTrigger
            id={id}
            size={size}
            aria-label={resolvedLabel}
            className={triggerClassName}
          >
            <SelectValue placeholder={t("languageSelect.placeholder")} />
          </SelectTrigger>
          <SelectContent>
            {INTERVIEW_LANGUAGES.map((l) => (
              <SelectItem key={toItem(l.code)} value={toItem(l.code)}>
                {l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Mobile / touch: vaul bottom sheet */}
      <div className="contents md:hidden">
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerTrigger
            id={id}
            disabled={disabled}
            aria-label={resolvedLabel}
            className={cn(
              "border-input text-foreground flex items-center justify-between gap-2 rounded-lg border bg-background px-3.5 text-sm shadow-xs outline-none transition-[color,box-shadow,border-color] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50",
              size === "sm" ? "h-9" : "h-11",
              triggerClassName,
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Languages className="size-4 shrink-0 opacity-70" aria-hidden />
              <span className="truncate">{current}</span>
            </span>
            <ChevronDown className="size-4 shrink-0 opacity-50" aria-hidden />
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{resolvedLabel}</DrawerTitle>
            </DrawerHeader>
            <ul className="max-h-[60vh] overflow-y-auto px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              {INTERVIEW_LANGUAGES.map((l) => {
                const selected = l.code === value;
                return (
                  <li key={toItem(l.code)}>
                    <DrawerClose asChild>
                      <button
                        type="button"
                        onClick={() => onValueChange(l.code)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-start text-[15px] transition-colors active:bg-accent",
                          selected ? "bg-accent/60 font-medium" : "hover:bg-accent/40",
                        )}
                      >
                        <span>{l.label}</span>
                        {selected ? (
                          <Check className="text-primary size-4 shrink-0" aria-hidden />
                        ) : null}
                      </button>
                    </DrawerClose>
                  </li>
                );
              })}
            </ul>
          </DrawerContent>
        </Drawer>
      </div>
    </>
  );
}
