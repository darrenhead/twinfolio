"use client";

import { useLocale, useTranslations } from "next-intl";

import { SidebarMenuButton } from "@/components/ui/sidebar";
import { LanguagePicker } from "@/components/i18n/language-picker";
import { LocaleGlyph } from "@/components/i18n/locale-glyph";
import { localeMeta, type Locale } from "@/lib/i18n/config";

const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden";

/**
 * Footer UI-language switch, styled as a sidebar menu row (sibling of
 * ThemeToggleRow). The button shows the current language's flag/globe + native
 * name and is the picker's trigger. No `tooltip` prop here — it would wrap the
 * button and break the picker's `asChild` clone.
 */
export function LanguageRow() {
  const t = useTranslations("languagePicker");
  const locale = useLocale();
  const current = localeMeta[locale as Locale] ?? localeMeta.en;

  return (
    <LanguagePicker
      trigger={
        <SidebarMenuButton
          aria-label={t("trigger")}
          className="h-11 text-sm group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-2!"
        >
          <span className="flex size-[22px] shrink-0 items-center justify-center">
            <LocaleGlyph country={current.country} className="text-[18px]" />
          </span>
          <span className={COLLAPSED_HIDE}>{current.native}</span>
        </SidebarMenuButton>
      }
    />
  );
}
