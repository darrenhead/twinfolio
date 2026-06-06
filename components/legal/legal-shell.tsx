import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

/**
 * Shared chrome for the /privacy and /terms pages: a centred prose column with a
 * title + "last updated" line. Prose elements are styled via arbitrary-variant
 * classes so we don't depend on a typography plugin.
 *
 * Server-only presentational component (no client hooks) — the legal pages read
 * `config` and pass plain strings/JSX in.
 */
export function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  const t = useTranslations("legal");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6 sm:py-16">
      <header className="space-y-2">
        <h1 className="font-heading text-foreground text-3xl font-medium tracking-tight sm:text-4xl">
          {title}
        </h1>
        <p className="text-muted-foreground text-sm">{t("lastUpdated", { updated })}</p>
      </header>

      <article
        className={[
          "text-muted-foreground space-y-5 text-sm leading-relaxed",
          "[&_h2]:text-foreground [&_h2]:mt-8 [&_h2]:mb-1 [&_h2]:text-base [&_h2]:font-medium",
          "[&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-2",
          "[&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5",
          "[&_strong]:text-foreground",
          "[&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[12px]",
        ].join(" ")}
      >
        {children}
      </article>
    </main>
  );
}
