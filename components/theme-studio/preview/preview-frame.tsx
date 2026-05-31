"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { applyThemeToElement } from "@/lib/theme/apply-theme";
import { useThemeStudio } from "@/components/theme-studio/theme-context";

/**
 * Scoped wrapper that owns the live preview surface. The theme's CSS variables
 * are written here as inline styles, which take precedence over the site's
 * `:root` / `.dark` rules — so the studio chrome stays themed by the site while
 * the preview shows whatever's being edited.
 *
 * The `.dark` class is added/removed on this wrapper as the preview's mode
 * toggles, so any `dark:` variants used inside the preview blocks resolve
 * against the preview's mode, not the site's.
 */
export function PreviewFrame({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { payload, mode } = useThemeStudio();

  useEffect(() => {
    if (!ref.current) return;
    applyThemeToElement(ref.current, payload, mode);
  }, [payload, mode]);

  return (
    <div
      ref={ref}
      data-theme-preview
      className={className}
      style={{
        backgroundColor: "var(--background)",
        color: "var(--foreground)",
        fontFamily: "var(--font-sans)",
      }}
    >
      {children}
    </div>
  );
}
