"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { CorpusAddMenu } from "@/components/admin/corpus-add-menu";

const TABS = [
  { href: "/admin/knowledge", label: "Documents" },
  { href: "/admin/knowledge/projects", label: "Projects" },
] as const;

/**
 * Knowledge chrome: the "Knowledge" title, the Documents/Projects tab bar, and —
 * elevated to the title row, above the tabs — the corpus Add menu (Documents tab
 * only). The full-page doc editor / map get no chrome (they own their headers).
 * Client (for active-tab highlighting); write-permission data comes from the
 * server layout.
 */
export function KnowledgeChrome({
  canWrite,
  allowPdf,
  children,
}: {
  canWrite: boolean;
  allowPdf: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const onTab = pathname === "/admin/knowledge" || pathname === "/admin/knowledge/projects";

  if (!onTab) return <>{children}</>;

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Knowledge</h1>
          <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
            Everything your twin draws on — the documents and notes it&rsquo;s grounded in, and the
            projects shown in your portfolio.
          </p>
        </div>
        {pathname === "/admin/knowledge" && canWrite ? <CorpusAddMenu allowPdf={allowPdf} /> : null}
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
