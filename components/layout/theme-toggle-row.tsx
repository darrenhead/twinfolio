"use client";

import { useTheme } from "next-themes";
import { HugeiconsIcon } from "@hugeicons/react";
import { Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons";

import { SidebarMenuButton } from "@/components/ui/sidebar";

const COLLAPSED_HIDE = "group-data-[collapsible=icon]:hidden";

/**
 * Footer light/dark switch, styled as a sidebar menu row. Icons + label swap
 * via CSS `dark:` variants off the <html> class, so there's no mount gate and
 * no hydration mismatch (both render identically server + client).
 */
export function ThemeToggleRow() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <SidebarMenuButton
      tooltip="Toggle theme"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="h-11 text-sm group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-2!"
    >
      <HugeiconsIcon icon={Sun03Icon} className="size-[22px] dark:hidden" strokeWidth={1.5} />
      <HugeiconsIcon icon={Moon02Icon} className="hidden size-[22px] dark:block" strokeWidth={1.5} />
      <span className={COLLAPSED_HIDE}>
        <span className="dark:hidden">Dark mode</span>
        <span className="hidden dark:inline">Light mode</span>
      </span>
    </SidebarMenuButton>
  );
}
