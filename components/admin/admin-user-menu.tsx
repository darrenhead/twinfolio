"use client"

import Link from "next/link"
import { useTheme } from "next-themes"
import { useTranslations } from "next-intl"
import { ArrowLeft, Lock, Moon, Sun, UserCog } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/** Up-to-two-letter initials from a display name (e.g. "Darren Head" -> "DH"). */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ""
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return (words[0]![0]! + words[words.length - 1]![0]!).toUpperCase()
}

/**
 * Owner mark + menu in the top-right of the admin chrome.
 *
 * Single-tenant: there is no account, no sign-out, no cloud session. The
 * "user" is always the local owner, so the menu is just an identity header
 * plus a "View site" link and the dark/light toggle.
 *
 * Desktop and mobile share the same Radix DropdownMenu (the template has no
 * Drawer primitive and we add no deps).
 */
export function AdminUserMenu({
  storeLabel,
  hasToken = false,
  avatar,
  ownerName,
}: {
  storeLabel: string
  /** Whether ADMIN_TOKEN is configured — only then is "Lock Studio" meaningful. */
  hasToken?: boolean
  /** Persona photo — shown in the trigger; initials/icon fallback. */
  avatar?: string
  /** Persona name — drives the initials fallback. */
  ownerName?: string
}) {
  const t = useTranslations("adminChrome")
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const initials = ownerName ? initialsOf(ownerName) : ""

  async function lock() {
    try {
      await fetch("/api/admin/logout", { method: "POST" })
    } catch {
      /* ignore — reload re-evaluates the gate either way */
    }
    window.location.assign("/")
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("ownerMenu")}
          className="ring-offset-background focus-visible:ring-ring inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/60 bg-muted text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        >
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="size-full object-cover" />
          ) : initials ? (
            <span className="text-foreground text-xs font-semibold">{initials}</span>
          ) : (
            <UserCog className="size-4" aria-hidden />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="space-y-0.5">
          <span className="text-foreground block text-sm font-medium leading-tight">
            {t("owner")}
          </span>
          <span className="text-muted-foreground block truncate text-xs font-normal leading-tight">
            {t("savingTo", { storeLabel })}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/" className="cursor-pointer">
            <ArrowLeft className="size-4" aria-hidden />
            {t("viewSite")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault()
            setTheme(isDark ? "light" : "dark")
          }}
        >
          {isDark ? (
            <Sun className="size-4" aria-hidden />
          ) : (
            <Moon className="size-4" aria-hidden />
          )}
          {isDark ? t("lightMode") : t("darkMode")}
        </DropdownMenuItem>
        {hasToken ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault()
                void lock()
              }}
            >
              <Lock className="size-4" aria-hidden />
              {t("lockStudio")}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
