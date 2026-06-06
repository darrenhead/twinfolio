"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import {
  LayoutDashboard,
  User,
  FolderOpen,
  Palette,
  Settings,
  Rocket,
  type LucideIcon,
} from "lucide-react"

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

type NavItem = {
  href: string
  labelKey: string
  icon: LucideIcon
}

// The template's canonical admin routes. These map 1:1 to the existing
// pages under app/admin/* — do not drop any without removing its page.
// Onboarding (/welcome) is intentionally NOT here: it's the first-run wizard,
// reached from the Dashboard's "First-run wizard" card or on first use. Every
// field it sets is editable here as-and-when (Identity, Branding, Corpus…).
export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", labelKey: "dashboard", icon: LayoutDashboard },
  { href: "/admin/identity", labelKey: "identity", icon: User },
  { href: "/admin/knowledge", labelKey: "knowledge", icon: FolderOpen },
  { href: "/admin/appearance", labelKey: "appearance", icon: Palette },
  { href: "/admin/settings", labelKey: "settings", icon: Settings },
  { href: "/admin/deploy", labelKey: "deploy", icon: Rocket },
]

// Match the public sidebar's button rhythm for consistency across the app:
// 44px expanded (a11y touch target), forced 40px square in collapsed-icon mode.
const MENU_BUTTON_BASE =
  "h-11 text-sm group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2! group-data-[collapsible=icon]:justify-center"

const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden"

/**
 * Primary admin navigation. Client component so it can highlight the active
 * route off the current pathname. `/admin` matches exactly; deeper sections
 * match on prefix so e.g. /admin/identity stays lit on sub-pages.
 */
export function AdminNav() {
  const pathname = usePathname()
  const t = useTranslations("adminNav")

  return (
    <SidebarGroup>
      <SidebarGroupContent>
        <SidebarMenu>
          {ADMIN_NAV.map((item) => {
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`)
            const Icon = item.icon
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={isActive}
                  tooltip={t(item.labelKey)}
                  className={MENU_BUTTON_BASE}
                >
                  <Link href={item.href}>
                    <Icon className="size-[22px]" strokeWidth={1.5} />
                    <span className={COLLAPSED_HIDE}>{t(item.labelKey)}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
