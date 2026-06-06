"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

/**
 * Responsive color-mode control bound to the studio's EDITING mode (the mode
 * the preview + colors panel render), independent of the site theme.
 *
 *   - Desktop (≥ md): sliding-thumb pill — both icons visible.
 *   - Mobile (< md): a single icon-button that flips the mode on tap.
 */
export function ModeSwitch({
  mode,
  onChange,
}: {
  mode: "light" | "dark";
  onChange: (next: "light" | "dark") => void;
}) {
  const t = useTranslations("themeStudio");
  const isMobile = useIsMobile();
  const isDark = mode === "dark";

  if (isMobile) {
    const next: "light" | "dark" = isDark ? "light" : "dark";
    return (
      <button
        type="button"
        onClick={() => onChange(next)}
        aria-label={
          next === "dark" ? t("modeSwitch.switchToDark") : t("modeSwitch.switchToLight")
        }
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
      >
        {isDark ? <Moon className="size-4" /> : <Sun className="size-4" />}
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={t("modeSwitch.colorMode")}
      className="relative inline-flex h-9 w-[68px] shrink-0 items-center rounded-full bg-muted/60 p-0.5"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0.5 left-0.5 size-8 rounded-full bg-background shadow-sm transition-transform duration-200 ease-out"
        style={{ transform: isDark ? "translateX(32px)" : "translateX(0)" }}
      />
      <button
        type="button"
        role="radio"
        aria-checked={!isDark}
        aria-label={t("modeSwitch.lightMode")}
        onClick={() => onChange("light")}
        className={cn(
          "relative z-10 flex size-8 items-center justify-center rounded-full transition-colors",
          !isDark ? "text-foreground" : "text-muted-foreground/60 hover:text-foreground",
        )}
      >
        <Sun className="size-4" />
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={isDark}
        aria-label={t("modeSwitch.darkMode")}
        onClick={() => onChange("dark")}
        className={cn(
          "relative z-10 flex size-8 items-center justify-center rounded-full transition-colors",
          isDark ? "text-foreground" : "text-muted-foreground/60 hover:text-foreground",
        )}
      >
        <Moon className="size-4" />
      </button>
    </div>
  );
}
