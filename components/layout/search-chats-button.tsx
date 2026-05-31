"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { Search01Icon } from "@hugeicons/core-free-icons"

import { SidebarMenuButton } from "@/components/ui/sidebar"

const MENU_BUTTON_BASE =
  "h-11 text-sm group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2! group-data-[collapsible=icon]:justify-center"

const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden"

/**
 * Search chats — a plain button (no command dialog in the template). On click
 * it dispatches a `twinfolio:focus-composer` window event so the home composer
 * can grab focus when mounted, and otherwise degrades to a no-op. The full
 * darrenhead search dialog was dropped per the porting rules.
 */
export function SearchChatsButton() {
  const onClick = () => {
    if (typeof window === "undefined") return
    window.dispatchEvent(new CustomEvent("twinfolio:focus-composer"))
  }

  return (
    <SidebarMenuButton
      tooltip="Search chats"
      onClick={onClick}
      className={MENU_BUTTON_BASE}
    >
      <HugeiconsIcon
        icon={Search01Icon}
        className="size-[22px]"
        strokeWidth={1.5}
      />
      <span className={COLLAPSED_HIDE}>Search chats</span>
    </SidebarMenuButton>
  )
}
