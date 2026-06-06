"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/**
 * Small dark/light switch for the Studio shell. Icons switch via CSS `dark:`
 * variants off the <html> class — no mount gate, no hydration mismatch.
 */
export function AdminThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useTranslations("themeStudio");
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("themeToggle.toggleDarkMode")}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun className="h-4 w-4 dark:hidden" />
      <Moon className="hidden h-4 w-4 dark:block" />
    </Button>
  );
}
