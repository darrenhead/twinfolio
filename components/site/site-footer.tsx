import Link from "next/link";

/**
 * Small site footer. When `poweredBy` is set, shows a subtle attribution link.
 * Values are passed in from a server component that reads config.
 */
export function SiteFooter({
  siteName,
  poweredBy,
}: {
  siteName: string;
  poweredBy: boolean;
}) {
  return (
    <footer className="mt-24 border-t border-border/60">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
        <p>
          © {new Date().getFullYear()} {siteName}
        </p>
        {poweredBy ? (
          <Link
            href="https://github.com/twinfolio/twinfolio"
            target="_blank"
            rel="noreferrer noopener"
            className="transition-colors hover:text-foreground"
          >
            Powered by Twinfolio
          </Link>
        ) : null}
      </div>
    </footer>
  );
}
