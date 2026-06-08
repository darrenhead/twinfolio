"use client"

import { useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { SquarePen } from "lucide-react"

import { localeDir } from "@/lib/i18n/config"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  FolderLibraryIcon,
  LayoutAlignLeftIcon,
  PanelLeftOpenIcon,
} from "@hugeicons/core-free-icons"

import { BrandMark } from "@/components/layout/brand-mark"
import type { BrandMarkResolved } from "@/lib/brand"
import { LegalCorner } from "@/components/layout/legal-corner"
import { PoweredBy } from "@/components/layout/powered-by"
import { NewChatButton } from "@/components/layout/new-chat-button"
import { RecentChats } from "@/components/layout/recent-chats"
import { SearchChatsButton } from "@/components/layout/search-chats-button"
import { ThemeToggleRow } from "@/components/layout/theme-toggle-row"
import { LanguageRow } from "@/components/layout/language-row"
import { UsageMark } from "@/components/layout/usage-mark"
import { SidebarToggle } from "@/components/controls/sidebar-trigger"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"

/**
 * In collapsed icon mode, force the menu button to a comfortable square and
 * hide every non-icon child (text) — the shadcn defaults assume small 16px
 * icons. We use 22px for visual weight.
 *
 * Expanded: 44px height (a11y minimum touch target). Collapsed-icon mode
 * forces a 40x40 square with centred icon.
 */
const MENU_BUTTON_BASE =
  "h-11 text-sm group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2! group-data-[collapsible=icon]:justify-center"

const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden"

type NavItem = {
  href: string
  labelKey: "projects"
  icon: typeof FolderLibraryIcon
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/projects",
    labelKey: "projects",
    icon: FolderLibraryIcon,
  },
]

/**
 * The public-site left rail. Adapted from darrenhead's SiteSidebar with all
 * Supabase / auth / owner logic dropped — there is one local visitor.
 *
 * `name` + `avatar` are passed in from the server layout (which owns the
 * `config` import) so this island can stay a client component for the
 * active-route highlighting.
 */
export function SiteSidebar({
  name,
  avatar,
  brand,
  brandLabel,
  poweredBy = false,
  hasProjects = false,
  isOwner = false,
}: {
  name: string
  avatar?: string
  brand?: BrandMarkResolved
  /** Org name paired with an uploaded logo when the brand differs from the
   *  person (person-at-org); undefined for a solo site. */
  brandLabel?: string
  /** Show the "Powered by Twinfolio" credit badge (config.site.poweredBy). */
  poweredBy?: boolean
  /** Whether the owner has any projects — hides the Projects nav item when none. */
  hasProjects?: boolean
  /** The authenticated owner (or local dev) — shows the "Edit site" link into
   *  the Studio. Never set for public visitors. */
  isOwner?: boolean
}) {
  const pathname = usePathname()
  const t = useTranslations("nav")
  // RTL locales dock the rail on the right so it mirrors the content flow.
  const side = localeDir(useLocale()) === "rtl" ? "right" : "left"

  // Mobile: the rail is a Sheet that stays open after a tap. Close it whenever
  // the route changes so picking a nav item (Projects, Usage, a recent chat,
  // New chat) dismisses the drawer instead of leaving it covering the page.
  const { isMobile, setOpenMobile } = useSidebar()
  useEffect(() => {
    if (isMobile) setOpenMobile(false)
  }, [pathname, isMobile, setOpenMobile])

  // Hide the Projects nav item when the owner has no projects to show.
  const navItems = NAV_ITEMS.filter((i) => i.href !== "/projects" || hasProjects)

  return (
    <Sidebar side={side} collapsible="icon" className="border-e-0">
      <SidebarHeader className="pb-0">
        {/* EXPANDED: brand mark on the left, collapse toggle on the right.
            The wrapper carries data-brand-name so the preview bridge can swap the
            wordmark to the draft identity in the onboarding iframe (preview-only,
            ephemeral DOM sync — no effect on the live site). */}
        <div
          data-brand-name
          className="flex items-center justify-between gap-2 px-2 pt-1 group-data-[collapsible=icon]:hidden"
        >
          <BrandMark name={name} avatar={avatar} brand={brand} brandLabel={brandLabel} />
          <SidebarToggle
            showWhen="open"
            icon={LayoutAlignLeftIcon}
            hoverIcon={PanelLeftOpenIcon}
          />
        </div>

        {/* COLLAPSED: brand mark only (acts as the expand toggle). */}
        <div className="hidden justify-center pt-1 group-data-[collapsible=icon]:flex">
          <BrandMark name={name} avatar={avatar} brand={brand} brandLabel={brandLabel} />
        </div>

        {/* Sticky-top primary actions — pinned outside SidebarContent so they
            stay visible when the chat list overflows (ChatGPT pattern). */}
        <SidebarMenu>
          <SidebarMenuItem>
            <NewChatButton />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SearchChatsButton />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {navItems.length > 0 ? (
          <SidebarGroup className="pt-0.5">
            <SidebarGroupContent>
              <SidebarMenu>
                {navItems.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`)
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={t(item.labelKey)}
                        className={MENU_BUTTON_BASE}
                      >
                        <Link href={item.href}>
                          <HugeiconsIcon
                            icon={item.icon}
                            className="size-[22px]"
                            strokeWidth={1.5}
                          />
                          <span className={COLLAPSED_HIDE}>{t(item.labelKey)}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}

        {/* Recent conversations — hidden in collapsed-icon mode (no room for
            truncated titles). */}
        <SidebarGroup className={COLLAPSED_HIDE}>
          <SidebarGroupContent>
            <RecentChats />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-2 pb-[max(env(safe-area-inset-bottom),16px)]">
        <SidebarMenu>
          {/* Owner-only: a way back into the Studio to edit content. Hidden
              from public visitors (isOwner is false for them). */}
          {isOwner ? (
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                tooltip={t("editSite")}
                className={MENU_BUTTON_BASE}
              >
                <Link href="/admin">
                  <SquarePen className="size-[22px]" strokeWidth={1.5} />
                  <span className={COLLAPSED_HIDE}>{t("editSite")}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
          <SidebarMenuItem>
            <ThemeToggleRow />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <LanguageRow />
          </SidebarMenuItem>
          <SidebarMenuItem>
            <UsageMark />
          </SidebarMenuItem>
        </SidebarMenu>

        {/* Full-width divider — break out of the footer's p-2 with negative
            horizontal margin so the line runs edge-to-edge (ChatGPT footer). */}
        <div className="border-border/50 -mx-2 border-t group-data-[collapsible=icon]:hidden" />

        <LegalCorner
          variant="strip"
          className="group-data-[collapsible=icon]:hidden"
        />

        {poweredBy ? (
          <PoweredBy className="group-data-[collapsible=icon]:hidden" />
        ) : null}
      </SidebarFooter>

      {/* Thin clickable strip at the rail's outer edge — desktop only. Lets
          users re-expand from collapsed-icon mode without a header trigger. */}
      <SidebarRail />
    </Sidebar>
  )
}
