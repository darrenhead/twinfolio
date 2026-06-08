import { cookies } from "next/headers"

import { SiteHeader } from "@/components/layout/site-header"
import { SiteSidebar } from "@/components/layout/site-sidebar"
import { PreviewThemeBridge } from "@/components/layout/preview-theme-bridge"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { resolveBrandMark } from "@/lib/brand"
import { config } from "@/lib/config"
import { ADMIN_COOKIE_NAME, isAdminCookie } from "@/lib/auth/admin"

/**
 * Public-site chrome: a collapsible left rail (brand + nav + chat history) and
 * a thin top header with the persona identity + contact CTA. Applied to every
 * route inside `app/(public)/`.
 *
 * Adapted from darrenhead's public layout — the auto-close / swipe-close /
 * keyboard-shortcut / page-transition islands were dropped for the template.
 */
export default async function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Hydrate the sidebar's open/closed state from a cookie so it doesn't
  // flicker between SSR and client mount.
  const cookieStore = await cookies()
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false"
  // The owner (open in local dev, or a matching tw_admin cookie when ADMIN_TOKEN
  // is set) gets a path back into the Studio from their own site; public
  // visitors never see it.
  const isOwner = isAdminCookie(cookieStore.get(ADMIN_COOKIE_NAME)?.value)

  const { name, avatar } = config.persona
  const brand = resolveBrandMark(config.site, config.persona)
  // Person-at-org: when the site/brand name differs from the person, label the
  // sidebar logo with the org name (e.g. "Sigma Mentoring"). Solo sites (site
  // name == persona name) pass nothing and render as before.
  const brandLabel =
    config.site.name && config.site.name !== config.persona.name
      ? config.site.name
      : undefined

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      {/* No-op on the live site; applies the studio's draft theme when this
          site is embedded as a preview iframe in the admin (?preview=1). */}
      <PreviewThemeBridge />
      <SiteSidebar
        name={name}
        avatar={avatar}
        brand={brand}
        brandLabel={brandLabel}
        poweredBy={config.site.poweredBy}
        hasProjects={config.projects.length > 0}
        isOwner={isOwner}
      />
      <SidebarInset className="bg-transparent">
        <SiteHeader />
        {children}
      </SidebarInset>
    </SidebarProvider>
  )
}
