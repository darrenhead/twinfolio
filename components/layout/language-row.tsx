"use client";

import { useLocale, useTranslations } from "next-intl";
import { Languages } from "lucide-react";

import { SidebarMenuButton } from "@/components/ui/sidebar";
import { LanguagePicker } from "@/components/i18n/language-picker";
import { localeMeta, type Locale } from "@/lib/i18n/config";

const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden";

/**
 * Footer UI-language switch, styled as a sidebar menu row (sibling of
 * ThemeToggleRow). The button is the picker's trigger; choosing a language
 * opens the responsive sheet/dialog from {@link LanguagePicker}. No `tooltip`
 * prop here — it would wrap the button and break the picker's `asChild` clone.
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
          <Languages className="size-[22px]" strokeWidth={1.5} />
          <span className={COLLAPSED_HIDE}>{current.native}</span>
        </SidebarMenuButton>
      }
    />
  );
}
