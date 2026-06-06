import Link from "next/link"
import { useTranslations } from "next-intl"
import { HugeiconsIcon } from "@hugeicons/react"
import { Analytics01Icon } from "@hugeicons/core-free-icons"

import {
  SidebarMenuButton,
} from "@/components/ui/sidebar"

const MENU_BUTTON_BASE =
  "h-11 text-sm group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2! group-data-[collapsible=icon]:justify-center"

const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden"

/**
 * Footer "Usage" row. Static affordance linking to /usage — the live
 * per-visitor quota meter from darrenhead (Supabase-backed) was dropped per
 * the porting rules; this template surfaces the link without a number.
 */
export function UsageMark() {
  const t = useTranslations("adminChrome")
  return (
    <SidebarMenuButton asChild tooltip={t("usage")} className={MENU_BUTTON_BASE}>
      <Link href="/usage">
        <HugeiconsIcon
          icon={Analytics01Icon}
          className="size-[22px]"
          strokeWidth={1.5}
        />
        <span className={COLLAPSED_HIDE}>{t("usage")}</span>
      </Link>
    </SidebarMenuButton>
  )
}
