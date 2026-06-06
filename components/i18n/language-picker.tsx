"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Check, Languages } from "lucide-react";

import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { locales, localeMeta, type Locale } from "@/lib/i18n/config";
import { setLocale } from "@/app/actions/locale";
import { Button } from "@/components/ui/button";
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

/**
 * UI language switcher — the sibling of the theme toggle. Tapping it opens a
 * vaul bottom sheet on mobile and a centered dialog on desktop, both listing
 * every configured locale by its native name. Choosing one writes the locale
 * cookie (server action) and refreshes so Server Components re-render in the
 * new language; the URL never changes.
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

  const current = localeMeta[activeLocale as Locale] ?? localeMeta.en;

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

  const options = (
    <div role="listbox" aria-label={t("title")} className="grid gap-1.5 sm:grid-cols-2">
      {locales.map((code) => {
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
              "flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors disabled:opacity-60",
              active
                ? "border-primary/50 bg-primary/5"
                : "border-border hover:bg-accent hover:text-foreground",
            )}
          >
            <span className="min-w-0">
              <span className="text-foreground block truncate font-medium">{meta.native}</span>
              <span className="text-muted-foreground block truncate text-xs">{meta.english}</span>
            </span>
            {active ? <Check className="text-primary size-4 shrink-0" aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{triggerNode}</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t("title")}</DrawerTitle>
            <DrawerDescription>{t("description")}</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {options}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{triggerNode}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {options}
      </DialogContent>
    </Dialog>
  );
}
