"use client"

import { useTranslations } from "next-intl"
import { HugeiconsIcon } from "@hugeicons/react"
import { SidebarLeft01Icon } from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { useSidebar } from "@/components/ui/sidebar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useRipple } from "@/hooks/use-ripple"
import { cn } from "@/lib/utils"

type IconSvg = typeof SidebarLeft01Icon

type SidebarToggleProps = {
  className?: string
  /**
   * Visibility gate based on the *current viewport's* sidebar state:
   * - "always" (default): always render
   * - "open":   render only when the sidebar is open
   * - "closed": render only when the sidebar is closed
   */
  showWhen?: "always" | "open" | "closed"
  /** Default-state icon. */
  icon?: IconSvg
  /** Optional alternate icon shown on hover (Gemini-style swap). */
  hoverIcon?: IconSvg
}

/**
 * Sidebar open/close toggle. Adapted from darrenhead's controls/sidebar-trigger;
 * reads the live sidebar state from `useSidebar()` so it works for both the
 * desktop rail and the mobile offcanvas sheet.
 */
export function SidebarToggle({
  className,
  showWhen = "always",
  icon = SidebarLeft01Icon,
  hoverIcon,
}: SidebarToggleProps) {
  const t = useTranslations("nav")
  const { open, openMobile, isMobile, toggleSidebar } = useSidebar()
  const isOpen = isMobile ? openMobile : open
  const onRipple = useRipple()

  if (showWhen === "open" && !isOpen) return null
  if (showWhen === "closed" && isOpen) return null

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          onPointerDown={onRipple}
          aria-label={isOpen ? t("closeSidebar") : t("openSidebar")}
          // 44×44 meets Apple HIG / Material's minimum touch-target.
          // The icon stays 22px; the extra padding is the hit area.
          // `relative overflow-hidden` lets the ripple span anchor +
          // clip to the rounded button shape.
          className={cn(
            "group/toggle relative size-11 overflow-hidden",
            className,
          )}
        >
          <HugeiconsIcon
            icon={icon}
            className={cn(
              "size-[22px]",
              hoverIcon && "group-hover/toggle:hidden",
            )}
            strokeWidth={1.5}
          />
          {hoverIcon ? (
            <HugeiconsIcon
              icon={hoverIcon}
              className="hidden size-[22px] group-hover/toggle:block"
              strokeWidth={1.5}
            />
          ) : null}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {isOpen ? t("closeSidebar") : t("openSidebar")} ·{" "}
        <kbd className="font-mono text-[10px]">⌘ B</kbd>
      </TooltipContent>
    </Tooltip>
  )
}
