"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

/**
 * Admin chrome breadcrumb trail, shown in the sticky topbar. Built off the URL
 * path with a small static label map. The leading `/admin` segment collapses to
 * "Dashboard"; deeper paths render their section labels. Unknown segments are
 * title-cased so nothing breaks if a new sub-route appears.
 *
 * Adapted from darrenhead's admin breadcrumbs for the template's nav.
 */
const LABELS: Record<string, string> = {
  onboarding: "Onboarding",
  identity: "Identity",
  knowledge: "Knowledge",
  branding: "Branding",
  appearance: "Appearance",
  theme: "Theme",
  models: "Models",
  usage: "Usage",
  settings: "Settings",
  deploy: "Deploy",
}

type Crumb = { href: string; label: string }

function labelFor(segment: string): string {
  return LABELS[segment] ?? segment.charAt(0).toUpperCase() + segment.slice(1)
}

function getCrumbs(pathname: string): Crumb[] {
  const parts = pathname.split("/").filter(Boolean)
  if (parts.length === 0 || parts[0] !== "admin") return []
  if (parts.length === 1) return [{ href: "/admin", label: "Dashboard" }]

  const tail = parts.slice(1)
  return tail.map((segment, i) => {
    // A knowledge child segment is a filename (or "new") — show it literally,
    // decoded, rather than title-casing it like a section name.
    const label =
      tail[i - 1] === "knowledge"
        ? segment === "new"
          ? "New note"
          : safeDecode(segment)
        : labelFor(segment)
    return { href: "/admin/" + tail.slice(0, i + 1).join("/"), label }
  })
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function AdminBreadcrumbs() {
  const pathname = usePathname()
  const crumbs = getCrumbs(pathname ?? "/admin")

  if (crumbs.length === 0) return null

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-xs">
        {crumbs.map((c, i) => {
          const isLast = i === crumbs.length - 1
          return (
            <li key={c.href} className="flex min-w-0 items-center gap-1.5">
              {i > 0 ? (
                <span aria-hidden className="text-muted-foreground/50">
                  /
                </span>
              ) : null}
              {isLast ? (
                <span
                  className="text-foreground truncate font-medium"
                  aria-current="page"
                >
                  {c.label}
                </span>
              ) : (
                <Link
                  href={c.href}
                  className="text-muted-foreground hover:text-foreground truncate transition-colors"
                >
                  {c.label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
