"use client";

import * as React from "react";
import { Popover } from "radix-ui";
import { Drawer } from "vaul";
import { Check, ChevronsUpDown, Search, Wrench } from "lucide-react";
import { useTranslations } from "next-intl";

import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { ProviderLogo } from "@/components/models/provider-logo";

export type ModelOption = {
  id: string;
  name: string;
  contextLength: number | null;
  promptPerM: number | null;
  completionPerM: number | null;
  supportsTools: boolean;
  isFree: boolean;
};

/** Small green "Free" pill for $0 OpenRouter models. */
function FreeBadge() {
  const t = useTranslations("models");
  return (
    <span className="rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
      {t("free")}
    </span>
  );
}

type ModelPickerProps = {
  value: string;
  onChange: (id: string) => void;
  models: ModelOption[];
  placeholder?: string;
  /** id of the visible <Label> describing this picker — becomes the trigger
   *  button's accessible name (the button is custom, not a native input). */
  ariaLabelledby?: string;
};

/** "openai/gpt-4o" → "openai". */
function providerOf(modelId: string): string {
  const id = (modelId ?? "").trim().toLowerCase();
  const slash = id.indexOf("/");
  return slash >= 0 ? id.slice(0, slash) : "other";
}

/** Title-case a provider slug for group headers. */
function providerLabel(slug: string): string {
  const known: Record<string, string> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    google: "Google",
    "meta-llama": "Meta",
    meta: "Meta",
    mistralai: "Mistral",
    mistral: "Mistral",
    "x-ai": "xAI",
    xai: "xAI",
    deepseek: "DeepSeek",
    cohere: "Cohere",
    qwen: "Qwen",
    alibaba: "Qwen",
    perplexity: "Perplexity",
  };
  if (known[slug]) return known[slug];
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

function formatPrice(perM: number | null, freeLabel: string): string {
  if (perM == null) return "—";
  if (perM === 0) return freeLabel;
  return `$${perM >= 1 ? perM.toFixed(2) : perM.toFixed(3)}/1M`;
}

/** Strip a leading "Provider:" / "provider/" prefix for a tighter trigger label. */
function shortName(option: ModelOption): string {
  return option.name || option.id;
}

type Group = { slug: string; label: string; items: ModelOption[] };

function groupAndFilter(models: ModelOption[], query: string): Group[] {
  const q = query.trim().toLowerCase();
  const matched = q
    ? models.filter(
        (m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q),
      )
    : models;

  const map = new Map<string, ModelOption[]>();
  for (const m of matched) {
    const slug = providerOf(m.id);
    const bucket = map.get(slug);
    if (bucket) bucket.push(m);
    else map.set(slug, [m]);
  }

  return Array.from(map.entries())
    .map(([slug, items]) => ({ slug, label: providerLabel(slug), items }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/* -------------------------------------------------------------------------- */
/* Shared list                                                                */
/* -------------------------------------------------------------------------- */

function ModelList({
  models,
  value,
  query,
  setQuery,
  onPick,
  autoFocusSearch,
}: {
  models: ModelOption[];
  value: string;
  query: string;
  setQuery: (q: string) => void;
  onPick: (id: string) => void;
  autoFocusSearch?: boolean;
}) {
  const t = useTranslations("models");
  const groups = React.useMemo(() => groupAndFilter(models, query), [models, query]);
  const empty = groups.length === 0;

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
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchLabel")}
          className="h-10 w-full rounded-3xl bg-muted/60 ps-10 pe-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:bg-muted"
        />
      </div>

      <div className="mt-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-2">
        {empty ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            {t("noMatches", { query })}
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.slug} className="py-1">
              <div className="px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {group.label}
              </div>
              {group.items.map((m) => {
                const selected = m.id === value;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => onPick(m.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-start transition-colors",
                      selected ? "bg-primary/10" : "hover:bg-muted/70",
                    )}
                  >
                    <ProviderLogo modelId={m.id} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{m.name}</span>
                      <span className="block truncate font-mono text-[11px] text-muted-foreground">
                        {m.id}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {m.supportsTools ? (
                        <Wrench
                          className="size-3.5 text-muted-foreground"
                          aria-label={t("supportsTools")}
                        />
                      ) : null}
                      {m.isFree ? (
                        <FreeBadge />
                      ) : (
                        <span className="font-mono text-xs text-muted-foreground">
                          {formatPrice(m.promptPerM, t("free"))}
                        </span>
                      )}
                      <Check
                        className={cn(
                          "size-4 shrink-0 text-primary transition-opacity",
                          selected ? "opacity-100" : "opacity-0",
                        )}
                        aria-hidden
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Trigger                                                                    */
/* -------------------------------------------------------------------------- */

const TriggerButton = React.forwardRef<
  HTMLButtonElement,
  {
    selected: ModelOption | null;
    value: string;
    placeholder: string;
  } & React.ComponentProps<"button">
>(function TriggerButton({ selected, value, placeholder, className, ...props }, ref) {
  const hasValue = Boolean(value);
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        "flex h-11 w-full items-center gap-2.5 rounded-3xl bg-muted/50 px-3.5 text-start text-sm outline-none transition-colors hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/30 aria-expanded:bg-muted",
        className,
      )}
      {...props}
    >
      {hasValue ? <ProviderLogo modelId={value} /> : null}
      <span className="min-w-0 flex-1">
        {selected ? (
          <span className="block truncate font-medium">{shortName(selected)}</span>
        ) : hasValue ? (
          <span className="block truncate font-mono text-xs">{value}</span>
        ) : (
          <span className="block truncate text-muted-foreground">{placeholder}</span>
        )}
      </span>
      {selected?.isFree ? <FreeBadge /> : null}
      <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
});

/* -------------------------------------------------------------------------- */
/* ModelPicker                                                                */
/* -------------------------------------------------------------------------- */

export function ModelPicker({
  value,
  onChange,
  models,
  placeholder,
  ariaLabelledby,
}: ModelPickerProps) {
  const t = useTranslations("models");
  const isMobile = useIsMobile();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const resolvedPlaceholder = placeholder ?? t("triggerPlaceholder");

  const selected = React.useMemo(
    () => models.find((m) => m.id === value) ?? null,
    [models, value],
  );

  const handlePick = React.useCallback(
    (id: string) => {
      onChange(id);
      setOpen(false);
    },
    [onChange],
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
            selected={selected}
            value={value}
            placeholder={resolvedPlaceholder}
            aria-labelledby={ariaLabelledby}
          />
        </Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mt-24 flex flex-col rounded-t-3xl bg-popover pb-[env(safe-area-inset-bottom)] text-popover-foreground shadow-xl outline-none">
            <div className="mx-auto mt-3 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/30" />
            <Drawer.Title className="px-4 pt-1 pb-2 text-sm font-medium">
              {t("drawerTitle")}
            </Drawer.Title>
            <Drawer.Description className="sr-only">
              {t("drawerDescription")}
            </Drawer.Description>
            <ModelList
              models={models}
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
          selected={selected}
          value={value}
          placeholder={resolvedPlaceholder}
          aria-labelledby={ariaLabelledby}
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[var(--radix-popover-trigger-width)] min-w-72 overflow-hidden rounded-3xl bg-popover text-popover-foreground shadow-xl ring-1 ring-border/60 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
        >
          <ModelList
            models={models}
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

export default ModelPicker;
