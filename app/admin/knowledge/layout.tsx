"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin/knowledge", label: "Documents" },
  { href: "/admin/knowledge/projects", label: "Projects" },
] as const;

/**
 * Knowledge shell — one nav item fronting two tabs (Documents + Projects), using
 * the same underline tab-bar as Settings. The full-page doc editor
 * (/admin/knowledge/<file> or /new) gets no chrome — it owns its own header,
 * like the Theme Studio — so the tab bar + title only show on the two tabs.
 */
export default function KnowledgeLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const onTab = pathname === "/admin/knowledge" || pathname === "/admin/knowledge/projects";

  if (!onTab) return <>{children}</>;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Knowledge</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Everything your twin draws on — the documents and notes it&rsquo;s grounded in, and the
          projects shown in your portfolio.
        </p>
      </header>

      <nav className="border-border flex gap-1 border-b" aria-label="Knowledge sections">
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
