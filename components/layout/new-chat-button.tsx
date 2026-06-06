"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { HugeiconsIcon } from "@hugeicons/react"
import { Edit02Icon } from "@hugeicons/core-free-icons"

import { SidebarMenuButton } from "@/components/ui/sidebar"

const MENU_BUTTON_BASE =
  "h-11 text-sm group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2! group-data-[collapsible=icon]:justify-center"

const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden"

/**
 * "New chat" sidebar entry. Active when pathname is `/` (the empty-state
 * landing). Click takes the visitor home — the chat surface mounts fresh
 * with no hydrated messages, ready for a brand new conversation.
 *
 * Client because it needs usePathname() for the active-state highlight.
 */
export function NewChatButton() {
  const pathname = usePathname()
  const isActive = pathname === "/"
  const t = useTranslations("nav")

  return (
    <SidebarMenuButton
      asChild
      isActive={isActive}
      tooltip={t("newChat")}
      className={`font-medium ${MENU_BUTTON_BASE}`}
    >
      <Link href="/">
        <HugeiconsIcon
          icon={Edit02Icon}
          className="size-[22px]"
          strokeWidth={1.5}
        />
        <span className={COLLAPSED_HIDE}>{t("newChat")}</span>
      </Link>
    </SidebarMenuButton>
  )
}
