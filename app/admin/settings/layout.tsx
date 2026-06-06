"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

/**
 * Settings shell — one nav item ("Settings") fronting three tabs: Models (the
 * brain), Usage (spend limits), and Keys & retrieval. Each tab is its own
 * sub-route so it keeps its own save model (Models/Usage are config editors,
 * Keys is a server page), avoiding a shared-config race.
 */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations("adminSettings");

  const TABS = [
    { href: "/admin/settings", label: t("tabs.models") },
    { href: "/admin/settings/usage", label: t("tabs.usage") },
    { href: "/admin/settings/keys", label: t("tabs.keysAndRetrieval") },
  ] as const;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("heading")}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {t("subheading")}
        </p>
      </header>

      <nav className="border-border flex gap-1 border-b" aria-label={t("sectionsNavLabel")}>
        {TABS.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {children}
    </div>
  );
}
