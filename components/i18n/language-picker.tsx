"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Check, Languages, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { locales, localeMeta, type Locale } from "@/lib/i18n/config";
import { setLocale } from "@/app/actions/locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LocaleGlyph } from "@/components/i18n/locale-glyph";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

/** Show the search box once the list gets long enough to warrant it. */
const SEARCH_THRESHOLD = 12;

/**
 * UI language switcher — the sibling of the theme toggle. Tapping it opens a
 * vaul bottom sheet on mobile and a centered dialog on desktop, listing every
 * configured locale with its flag (or a globe for pan-regional languages) and
 * native name. A search filters the list once it's long. Choosing one writes
 * the locale cookie (server action) and refreshes so Server Components
 * re-render in the new language; the URL never changes.
 */
export function LanguagePicker({
  variant = "icon",
  trigger,
}: {
  variant?: "icon" | "full";
  /** Override the default trigger (e.g. a sidebar row). Rendered via `asChild`. */
  trigger?: React.ReactNode;
}) {
  const t = useTranslations("languagePicker");
  const activeLocale = useLocale();
  const isMobile = useIsMobile();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [pending, startTransition] = React.useTransition();

  const choose = React.useCallback(
    (locale: Locale) => {
      setOpen(false);
      if (locale === activeLocale) return;
      startTransition(async () => {
        await setLocale(locale);
        router.refresh();
      });
    },
    [activeLocale, router],
  );

  // Reset the search each time the picker opens (no effect → no cascading render).
  const handleOpenChange = React.useCallback((next: boolean) => {
    setOpen(next);
    if (next) setQuery("");
  }, []);

  const current = localeMeta[activeLocale as Locale] ?? localeMeta.en;
  const showSearch = locales.length > SEARCH_THRESHOLD;

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return locales;
    return locales.filter((code) => {
      const m = localeMeta[code];
      return (
        m.native.toLowerCase().includes(q) ||
        m.english.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q)
      );
    });
  }, [query]);

  const triggerNode =
    trigger ??
    (variant === "full" ? (
      <Button type="button" variant="outline" size="sm" aria-label={t("trigger")}>
        <Languages className="size-4" aria-hidden />
        {current.native}
      </Button>
    ) : (
      <Button type="button" variant="ghost" size="icon" aria-label={t("trigger")}>
        <Languages className="size-4" aria-hidden />
      </Button>
    ));

  const search = showSearch ? (
    <div className="relative">
      <Search
        className="text-muted-foreground pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2"
        aria-hidden
      />
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("searchPlaceholder")}
        aria-label={t("searchPlaceholder")}
        autoFocus={!isMobile}
        className="h-10 ps-9"
      />
    </div>
  ) : null;

  const list = (
    <div role="listbox" aria-label={t("title")} className="flex flex-col gap-1">
      {filtered.map((code) => {
        const meta = localeMeta[code];
        const active = code === activeLocale;
        return (
          <button
            key={code}
            type="button"
            role="option"
            aria-selected={active}
            disabled={pending}
            onClick={() => choose(code)}
            className={cn(
              "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-start text-sm transition-colors disabled:opacity-60",
              active
                ? "border-primary/50 bg-primary/5"
                : "border-transparent hover:bg-accent hover:text-foreground",
            )}
          >
            <LocaleGlyph country={meta.country} />
            <span className="min-w-0 flex-1">
              <span className="text-foreground block truncate font-medium">{meta.native}</span>
              <span className="text-muted-foreground block truncate text-xs">{meta.english}</span>
            </span>
            {active ? <Check className="text-primary size-4 shrink-0" aria-hidden /> : null}
          </button>
        );
      })}
      {filtered.length === 0 ? (
        <p className="text-muted-foreground px-3 py-6 text-center text-sm">{t("noResults")}</p>
      ) : null}
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerTrigger asChild>{triggerNode}</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t("title")}</DrawerTitle>
            <DrawerDescription>{t("description")}</DrawerDescription>
          </DrawerHeader>
          <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {search}
            {list}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{triggerNode}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {search}
        <div className="-mx-1 flex max-h-[55vh] flex-col gap-1 overflow-y-auto px-1">{list}</div>
      </DialogContent>
    </Dialog>
  );
}
