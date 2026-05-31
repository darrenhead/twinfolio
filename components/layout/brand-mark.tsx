"use client"

import Image from "next/image"
import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import { PanelLeftCloseIcon } from "@hugeicons/core-free-icons"

import { useSidebar } from "@/components/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

type BrandMarkProps = {
  /** Persona name — drives the wordmark + monogram fallback. */
  name: string
  /** Public path to a square avatar. Empty -> monogram of initials. */
  avatar?: string
  className?: string
  /** Size of the avatar/monogram in px (expanded mode). */
  size?: number
}

/** Up-to-two-letter initials from a display name (e.g. "Darren Head" -> "DH"). */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return "·"
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return (words[0]![0]! + words[words.length - 1]![0]!).toUpperCase()
}

/** Avatar image when `avatar` is set, else a monogram chip. */
function Glyph({
  name,
  avatar,
  size,
  className,
}: {
  name: string
  avatar?: string
  size: number
  className?: string
}) {
  if (avatar) {
    return (
      <Image
        src={avatar}
        alt=""
        width={size}
        height={size}
        priority
        unoptimized
        className={cn("shrink-0 rounded-full object-cover", className)}
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span
      aria-hidden
      className={cn(
        "bg-primary text-primary-foreground flex shrink-0 items-center justify-center rounded-full font-semibold",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.4),
      }}
    >
      {initialsOf(name)}
    </span>
  )
}

/**
 * Sidebar brand mark — the persona avatar (or initials monogram) paired with
 * the name wordmark + "Portfolio" subtitle when expanded, reduced to the icon
 * alone in collapsed-icon mode (where it hover-swaps to an "open sidebar" glyph
 * and acts as the expand toggle). Adapted from darrenhead's BrandMark.
 */
export function BrandMark({ name, avatar, className, size = 32 }: BrandMarkProps) {
  const { toggleSidebar, state, isMobile } = useSidebar()
  const isCollapsedIcon = !isMobile && state === "collapsed"

  if (isCollapsedIcon) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Open sidebar"
            className="group/brand-toggle hover:bg-accent/60 relative flex size-10 shrink-0 items-center justify-center rounded-full transition-colors"
          >
            <Glyph
              name={name}
              avatar={avatar}
              size={28}
              className="transition-opacity duration-150 group-hover/brand-toggle:opacity-0"
            />
            <HugeiconsIcon
              icon={PanelLeftCloseIcon}
              className="absolute inset-0 m-auto size-[22px] opacity-0 transition-opacity duration-150 group-hover/brand-toggle:opacity-100"
              strokeWidth={1.5}
            />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">Open sidebar</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <Link
      href="/"
      aria-label="Home"
      className={cn(
        "group/brand inline-flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-80",
        className,
      )}
    >
      <Glyph name={name} avatar={avatar} size={size} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-foreground truncate text-sm font-semibold">
          {name}
        </span>
        <span className="text-muted-foreground truncate text-[11px] tracking-wide">
          Portfolio
        </span>
      </span>
    </Link>
  )
}
