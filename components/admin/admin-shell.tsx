"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft, PanelLeftOpen, Sparkles } from "lucide-react"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { SidebarToggle } from "@/components/controls/sidebar-trigger"
import {
  LayoutAlignLeftIcon,
  Menu09Icon,
  PanelLeftOpenIcon,
} from "@hugeicons/core-free-icons"
import type { BrandMarkResolved } from "@/lib/brand"
import { cn } from "@/lib/utils"

import { AdminNav } from "./admin-nav"
import { AdminBreadcrumbs } from "./admin-breadcrumbs"
import { AdminUserMenu } from "./admin-user-menu"
import { NewActionLauncher } from "./new-action-launcher"

const MENU_BUTTON_BASE =
  "h-11 text-sm group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2! group-data-[collapsible=icon]:justify-center"

const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden"

/**
 * Admin chrome. Mirrors darrenhead's AdminShell — a rail-collapsible sidebar
 * (brand header + nav + "Back to site" footer) and a sticky topbar (mobile
 * hamburger + breadcrumbs + owner menu) wrapping the SidebarInset content.
 *
 * Single-tenant adaptations: no Supabase session, no page-transition island
 * (not in the template), and the user menu is a simple Owner mark.
 *
 * The Theme Studio (/admin/appearance/theme) needs vertical room for Module A's
 * StudioShell, so that route gets a full-bleed, self-scrolling content area
 * instead of the centered, vertically-padded max-w container the other pages
 * share. We detect it here off the pathname (the shell is already a client
 * component) so the server layout stays a thin wrapper.
 */
export function AdminShell({
  storeLabel,
  defaultOpen,
  hasToken = false,
  brand,
  avatar,
  ownerName,
  canWrite = false,
  allowPdf = false,
  children,
}: {
  storeLabel: string
  defaultOpen: boolean
  hasToken?: boolean
  /** Resolved brand mark — a set logo/photo replaces the "Studio" mark. */
  brand?: BrandMarkResolved
  /** Persona photo — shown in the top-right owner-menu trigger. */
  avatar?: string
  /** Persona name — drives the owner-menu initials fallback. */
  ownerName?: string
  /** Corpus writable — gates the New launcher's content actions. */
  canWrite?: boolean
  /** Backend supports PDFs — drives the launcher's upload accept list. */
  allowPdf?: boolean
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const fullBleed =
    pathname === "/admin/appearance/theme" || pathname === "/admin/knowledge/map"
  // Chromeless: the twin map is a pure full-canvas interaction — drop the top
  // header entirely (the sidebar rail still shows) so the graph owns the whole
  // content area. It carries its own floating Close.
  const chromeless = pathname === "/admin/knowledge/map"

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AdminSidebar
        storeLabel={storeLabel}
        brand={brand}
        canWrite={canWrite}
        allowPdf={allowPdf}
      />
      <SidebarInset className="bg-transparent">
        {chromeless ? null : (
          <AdminHeader
            storeLabel={storeLabel}
            hasToken={hasToken}
            avatar={avatar}
            ownerName={ownerName}
          />
        )}
        {fullBleed ? (
          // Tall, self-scrolling child (Theme Studio): fill the remaining
          // viewport height below the header and let the page manage its own
          // overflow. min-h-0 lets the flex child actually shrink/scroll.
          <main className="flex min-h-0 flex-1 flex-col">{children}</main>
        ) : (
          // Flex column so each page's SaveBar (mt-auto) pins to the viewport
          // bottom even when the content is short.
          <main className="flex flex-1 flex-col p-4 md:p-6">
            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">{children}</div>
          </main>
        )}
      </SidebarInset>
    </SidebarProvider>
  )
}

function AdminSidebar({
  storeLabel,
  brand,
  canWrite,
  allowPdf,
}: {
  storeLabel: string
  brand?: BrandMarkResolved
  canWrite: boolean
  allowPdf: boolean
}) {
  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader>
        {/* EXPANDED: Studio brand on the left, collapse toggle on the right.
            A set logo/photo image replaces the Studio wordmark lockup. */}
        <div className="flex items-center justify-between gap-2 px-2 pt-1 group-data-[collapsible=icon]:hidden">
          <Link
            href="/admin"
            aria-label="Admin dashboard"
            className="ring-offset-background focus-visible:ring-ring inline-flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
          >
            {brand?.kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brand.src} alt="" className="h-7 w-auto max-w-[160px] object-contain" />
            ) : (
              <>
                <span className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full">
                  <Sparkles className="size-4" aria-hidden />
                </span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="text-foreground text-sm font-medium">Studio</span>
                  <span className="text-muted-foreground text-[10px] font-medium tracking-wide uppercase">
                    Admin
                  </span>
                </span>
              </>
            )}
          </Link>
          <SidebarToggle
            showWhen="open"
            icon={LayoutAlignLeftIcon}
            hoverIcon={PanelLeftOpenIcon}
          />
        </div>

        {/* COLLAPSED: brand glyph doubles as the expand trigger (hover swaps to
            a panel-open icon, matching the public BrandMark behaviour). */}
        <div className="hidden justify-center pt-1 group-data-[collapsible=icon]:flex">
          <AdminBrandToggle brand={brand} />
        </div>
      </SidebarHeader>

      <SidebarContent>
        {/* Primary create action, pinned above navigation. Collapses to a
            circular FAB in icon mode (the launcher handles both states). */}
        <div className="px-2 pt-2 group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <NewActionLauncher canWrite={canWrite} allowPdf={allowPdf} />
        </div>
        <AdminNav />
      </SidebarContent>

      <SidebarFooter className="gap-2 pb-[max(env(safe-area-inset-bottom),8px)]">
        {/* Store target — the "Saving to" pill from the old shell, kept so the
            operator always knows where edits land. Hidden when collapsed. */}
        <div className="border-border bg-card text-muted-foreground mx-2 rounded-md border px-3 py-2 text-xs group-data-[collapsible=icon]:hidden">
          <div className="text-foreground font-medium">Saving to</div>
          <div className="mt-0.5 break-all">{storeLabel}</div>
        </div>

        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip="Back to site"
              className={MENU_BUTTON_BASE}
            >
              <Link href="/">
                <ArrowLeft className="size-[22px]" strokeWidth={1.5} />
                <span className={COLLAPSED_HIDE}>Back to site</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}

function AdminHeader({
  storeLabel,
  hasToken,
  avatar,
  ownerName,
}: {
  storeLabel: string
  hasToken: boolean
  avatar?: string
  ownerName?: string
}) {
  return (
    <header className="bg-background sticky top-0 z-10 flex h-14 items-center justify-between gap-3 px-3 md:px-6 pt-[env(safe-area-inset-top)]">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {/* Mobile-only hamburger → opens the offcanvas sidebar Sheet. Desktop
            relies on the rail/header toggle instead. */}
        <SidebarToggle icon={Menu09Icon} className="md:hidden" />
        <AdminBreadcrumbs />
      </div>
      <AdminUserMenu
        storeLabel={storeLabel}
        hasToken={hasToken}
        avatar={avatar}
        ownerName={ownerName}
      />
    </header>
  )
}

/**
 * Collapsed-state Studio brand + expand trigger. Mirrors the public BrandMark's
 * collapsed affordance: the glyph hover-swaps to a panel icon and acts as the
 * "open sidebar" button.
 */
function AdminBrandToggle({ brand }: { brand?: BrandMarkResolved }) {
  const { toggleSidebar } = useSidebar()
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Open sidebar"
          className={cn(
            "group/admin-brand-toggle hover:bg-accent/60 relative flex size-10 shrink-0 items-center justify-center rounded-full transition-colors",
          )}
        >
          {brand?.kind === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={brand.src}
              alt=""
              className="size-7 object-contain transition-opacity duration-150 group-hover/admin-brand-toggle:opacity-0"
            />
          ) : (
            <span className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-full transition-opacity duration-150 group-hover/admin-brand-toggle:opacity-0">
              <Sparkles className="size-4" aria-hidden />
            </span>
          )}
          <PanelLeftOpen
            className="absolute inset-0 m-auto size-[22px] opacity-0 transition-opacity duration-150 group-hover/admin-brand-toggle:opacity-100"
            strokeWidth={1.5}
            aria-hidden
          />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">Open sidebar</TooltipContent>
    </Tooltip>
  )
}
