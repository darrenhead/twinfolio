import Image from "next/image"
import Link from "next/link"
import { Menu09Icon } from "@hugeicons/core-free-icons"

import { SidebarToggle } from "@/components/controls/sidebar-trigger"
import { ThemeToggle } from "@/components/site/theme-toggle"
import { Button } from "@/components/ui/button"
import { config } from "@/lib/config"
import { cn } from "@/lib/utils"

/** Up-to-two-letter initials from a display name (e.g. "Darren Head" -> "DH"). */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return "·"
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return (words[0]![0]! + words[words.length - 1]![0]!).toUpperCase()
}

/**
 * Thin app-shell header inside the SidebarInset.
 *
 * - **Left**: hamburger (mobile) opens the offcanvas sidebar; a desktop
 *   identity block shows the persona headline + subheadline next to a small
 *   avatar / initials monogram (NO third-party logo).
 * - **Right**: the primary contact CTA from `config.cta`.
 *
 * Server component — reads `config` directly and renders static markup. Pads
 * the iOS notch via `env(safe-area-inset-top)`.
 */
export function SiteHeader() {
  const { persona, cta } = config
  const headline = persona.headline || persona.role
  const subheadline = persona.subheadline
  const avatar = persona.avatar

  return (
    <header className="bg-background sticky top-0 z-30 w-full pt-[env(safe-area-inset-top)]">
      <div className="flex h-14 items-center justify-between gap-3 px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <SidebarToggle icon={Menu09Icon} className="md:hidden" />

          {/* Desktop identity block — hidden on mobile to keep the chat-first
              surface clean. */}
          <div className="hidden items-center gap-3 md:flex">
            {avatar ? (
              <Image
                src={avatar}
                alt=""
                width={24}
                height={24}
                unoptimized
                className="size-6 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden
                className="bg-primary text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
              >
                {initialsOf(persona.name)}
              </span>
            )}
            <div className="flex flex-col gap-0 leading-tight">
              <p className="text-foreground text-xs font-medium">{headline}</p>
              {subheadline ? (
                <p className="text-muted-foreground text-[11px]">
                  {subheadline}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <ThemeToggle />
          <Button
            asChild
            className={cn("h-10 shrink-0 rounded-3xl px-4 text-sm font-medium shadow-sm")}
          >
            <Link href={cta.href} aria-label={cta.label}>
              {cta.label}
            </Link>
          </Button>
        </div>
      </div>
    </header>
  )
}
