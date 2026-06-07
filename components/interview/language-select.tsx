"use client";

import * as React from "react";
import { Popover } from "radix-ui";
import { Drawer } from "vaul";
import { Check, ChevronsUpDown, Languages, Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { INTERVIEW_LANGUAGES, type InterviewLanguage } from "@/lib/interview/languages";

function labelForCode(code: string): string {
  return INTERVIEW_LANGUAGES.find((l) => l.code === code)?.label ?? "English";
}

/** Case-insensitive match across English name, native name, and BCP-47 code. */
function filterLanguages(query: string): InterviewLanguage[] {
  const q = query.trim().toLowerCase();
  if (!q) return INTERVIEW_LANGUAGES;
  return INTERVIEW_LANGUAGES.filter((l) =>
    `${l.label} ${l.name} ${l.code}`.toLowerCase().includes(q),
  );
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

/* -------------------------------------------------------------------------- */
/* Shared searchable list                                                     */
/* -------------------------------------------------------------------------- */

function LanguageList({
  value,
  query,
  setQuery,
  onPick,
  autoFocusSearch,
}: {
  value: string;
  query: string;
  setQuery: (q: string) => void;
  onPick: (code: string) => void;
  autoFocusSearch?: boolean;
}) {
  const tp = useTranslations("languagePicker");
  const matches = React.useMemo(() => filterLanguages(query), [query]);

  return (
    <div className="flex max-h-[min(60vh,28rem)] flex-col">
      <div className="relative shrink-0 px-2 pt-2">
        <Search
          className="pointer-events-none absolute start-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          autoFocus={autoFocusSearch}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tp("searchPlaceholder")}
          aria-label={tp("searchPlaceholder")}
          className="h-10 w-full rounded-3xl bg-muted/60 ps-10 pe-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:bg-muted"
        />
      </div>

      <div className="mt-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
        {matches.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">{tp("noResults")}</p>
        ) : (
          matches.map((l) => {
            const selected = l.code === value;
            return (
              <button
                key={l.code || "en"}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onPick(l.code)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-start transition-colors",
                  selected ? "bg-primary/10" : "hover:bg-muted/70",
                )}
              >
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{l.label}</span>
                <Check
                  className={cn(
                    "size-4 shrink-0 text-primary transition-opacity",
                    selected ? "opacity-100" : "opacity-0",
                  )}
                  aria-hidden
                />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Trigger                                                                     */
/* -------------------------------------------------------------------------- */

const TriggerButton = React.forwardRef<
  HTMLButtonElement,
  { current: string; size: "sm" | "default" } & React.ComponentProps<"button">
>(function TriggerButton({ current, size, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        "flex w-full items-center gap-2 rounded-3xl bg-muted/50 px-3.5 text-start text-sm outline-none transition-colors hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/30 aria-expanded:bg-muted disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-9" : "h-11",
        className,
      )}
      {...props}
    >
      <Languages className="size-4 shrink-0 opacity-70" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{current}</span>
      <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
});

/* -------------------------------------------------------------------------- */
/* LanguageSelect                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Searchable language picker for the self-interview — mirrors the Models
 * combobox (Popover + search on desktop, a vaul bottom sheet on touch). Filters
 * 97 Gemini Live languages by English name, native name, or BCP-47 code. Same
 * value in/out as before, so callers don't care which surface rendered.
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
  const tp = useTranslations("languagePicker");
  const isMobile = useIsMobile();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const resolvedLabel = label ?? t("languageSelect.label");
  const current = labelForCode(value);

  const handlePick = React.useCallback(
    (code: string) => {
      onValueChange(code);
      // Reset here too: a controlled setOpen(false) doesn't fire onOpenChange,
      // so without this the query would persist into the next open.
      setQuery("");
      setOpen(false);
    },
    [onValueChange],
  );

  // Reset the search whenever the surface closes so it reopens clean.
  const handleOpenChange = React.useCallback((next: boolean) => {
    setOpen(next);
    if (!next) setQuery("");
  }, []);

  if (isMobile) {
    return (
      <Drawer.Root open={open} onOpenChange={handleOpenChange}>
        <Drawer.Trigger asChild>
          <TriggerButton
            id={id}
            current={current}
            size={size}
            disabled={disabled}
            aria-label={resolvedLabel}
            className={triggerClassName}
          />
        </Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mt-24 flex flex-col rounded-t-3xl bg-popover pb-[env(safe-area-inset-bottom)] text-popover-foreground shadow-xl outline-none">
            <div className="mx-auto mt-3 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/30" />
            <Drawer.Title className="px-4 pt-1 pb-2 text-sm font-medium">
              {resolvedLabel}
            </Drawer.Title>
            <Drawer.Description className="sr-only">{tp("description")}</Drawer.Description>
            <LanguageList
              value={value}
              query={query}
              setQuery={setQuery}
              onPick={handlePick}
            />
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <TriggerButton
          id={id}
          current={current}
          size={size}
          disabled={disabled}
          aria-label={resolvedLabel}
          className={triggerClassName}
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[var(--radix-popover-trigger-width)] min-w-64 overflow-hidden rounded-3xl bg-popover text-popover-foreground shadow-xl ring-1 ring-border/60 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
        >
          <LanguageList
            value={value}
            query={query}
            setQuery={setQuery}
            onPick={handlePick}
            autoFocusSearch
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
