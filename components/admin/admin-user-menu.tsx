"use client"

import Link from "next/link"
import { useTheme } from "next-themes"
import { ArrowLeft, Lock, Moon, Sun, UserCog } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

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
}: {
  storeLabel: string
  /** Whether ADMIN_TOKEN is configured — only then is "Lock Studio" meaningful. */
  hasToken?: boolean
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"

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
          aria-label="Owner menu"
          className="ring-offset-background focus-visible:ring-ring inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/60 bg-muted text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        >
          <UserCog className="size-4" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="space-y-0.5">
          <span className="text-foreground block text-sm font-medium leading-tight">
            Owner
          </span>
          <span className="text-muted-foreground block truncate text-xs font-normal leading-tight">
            Saving to {storeLabel}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/" className="cursor-pointer">
            <ArrowLeft className="size-4" aria-hidden />
            View site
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
          {isDark ? "Light mode" : "Dark mode"}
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
              Lock Studio
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
