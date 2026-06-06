import Link from "next/link"
import { useTranslations } from "next-intl"

import { cn } from "@/lib/utils"

const LEGAL_LINKS = [
  { href: "/privacy", labelKey: "privacy" },
  { href: "/terms", labelKey: "terms" },
] as const

/**
 * Quiet legal nav: `Privacy · Terms`.
 *
 * Two placements via `variant`:
 * - `"corner"`: absolute bottom-right of the page (desktop landing).
 *   Hidden on mobile because the chat input sticks to the bottom there.
 * - `"strip"`: inline centred strip suited to the sidebar footer.
 *
 * The links use Next `<Link>` for client-side nav — they're calm legal
 * affordances, not CTAs.
 */
export function LegalCorner({
  variant = "corner",
  className,
}: {
  variant?: "corner" | "strip"
  className?: string
}) {
  const t = useTranslations("nav")

  if (variant === "corner") {
    return (
      <nav
        aria-label={t("legal")}
        className={cn(
          "text-muted-foreground/70 absolute right-4 bottom-3 z-20 hidden items-center gap-1.5 text-[11px] md:flex",
          className,
        )}
      >
        {LEGAL_LINKS.map((link, i) => (
          <span key={link.href} className="flex items-center gap-1.5">
            {i > 0 && (
              <span aria-hidden className="text-muted-foreground/40">
                ·
              </span>
            )}
            <Link href={link.href} className="hover:text-foreground transition">
              {t(link.labelKey)}
            </Link>
          </span>
        ))}
      </nav>
    )
  }

  return (
    <nav
      aria-label={t("legal")}
      className={cn(
        "text-muted-foreground/70 flex items-center justify-center gap-1.5 text-[11px]",
        className,
      )}
    >
      {LEGAL_LINKS.map((link, i) => (
        <span key={link.href} className="flex items-center gap-1.5">
          {i > 0 && (
            <span aria-hidden className="text-muted-foreground/40">
              ·
            </span>
          )}
          <Link
            href={link.href}
            className="hover:text-foreground py-1 transition"
          >
            {t(link.labelKey)}
          </Link>
        </span>
      ))}
    </nav>
  )
}
