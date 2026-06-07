import Image from "next/image"
import Link from "next/link"
import { Menu09Icon } from "@hugeicons/core-free-icons"

import { getTranslations } from "next-intl/server"

import { SidebarToggle } from "@/components/controls/sidebar-trigger"
import { Button } from "@/components/ui/button"
import { config } from "@/lib/config"
import { DEFAULT_CONFIG } from "@/lib/config/schema"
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
export async function SiteHeader() {
  const { persona, cta } = config
  const t = await getTranslations("nav")
  // The contact CTA is owner-editable; localize it only while it's still the
  // English default ("Get in touch"). A customized label stays as written.
  const ctaLabel = cta.label === DEFAULT_CONFIG.cta.label ? t("getInTouch") : cta.label
  // Header identity strip = the PERSON (photo + name + title) — the brand/logo
  // lives in the sidebar. Line 1 is the full name, line 2 the role (editable
  // in admin → Identity). persona.headline/subheadline aren't used here.
  const title = persona.role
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
                width={28}
                height={28}
                unoptimized
                className="size-7 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden
                className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
              >
                {initialsOf(persona.name)}
              </span>
            )}
            <div className="flex flex-col gap-0 leading-tight">
              <p className="text-foreground text-xs font-semibold">{persona.name}</p>
              {title ? <p className="text-muted-foreground text-[11px]">{title}</p> : null}
            </div>
          </div>
        </div>

        <Button
          asChild
          className={cn("h-10 shrink-0 rounded-3xl px-4 text-sm font-medium shadow-sm")}
        >
          <Link href={cta.href} aria-label={ctaLabel}>
            {ctaLabel}
          </Link>
        </Button>
      </div>
    </header>
  )
}
