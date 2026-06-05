"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  User,
  Palette,
  Paintbrush,
  FolderOpen,
  Cpu,
  Gauge,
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
  label: string
  icon: LucideIcon
}

// The template's canonical admin routes. These map 1:1 to the existing
// pages under app/admin/* — do not drop any without removing its page.
// Onboarding (/welcome) is intentionally NOT here: it's the first-run wizard,
// reached from the Dashboard's "First-run wizard" card or on first use. Every
// field it sets is editable here as-and-when (Identity, Branding, Corpus…).
export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/identity", label: "Identity", icon: User },
  { href: "/admin/branding", label: "Branding", icon: Palette },
  { href: "/admin/theme", label: "Theme", icon: Paintbrush },
  { href: "/admin/knowledge", label: "Knowledge", icon: FolderOpen },
  { href: "/admin/models", label: "Models", icon: Cpu },
  { href: "/admin/usage", label: "Usage", icon: Gauge },
  { href: "/admin/settings", label: "Settings", icon: Settings },
  { href: "/admin/deploy", label: "Deploy", icon: Rocket },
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
                  tooltip={item.label}
                  className={MENU_BUTTON_BASE}
                >
                  <Link href={item.href}>
                    <Icon className="size-[22px]" strokeWidth={1.5} />
                    <span className={COLLAPSED_HIDE}>{item.label}</span>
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
