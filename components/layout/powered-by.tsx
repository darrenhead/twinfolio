import { useTranslations } from "next-intl";

import { TWINFOLIO_NAME, TWINFOLIO_URL } from "@/lib/brand";
import { cn } from "@/lib/utils";

/**
 * "Powered by Twinfolio" credit badge — a quiet nod to the open-source template,
 * rendered in the public sidebar footer when `config.site.poweredBy` is on
 * (Branding → Credit badge). Links to the project home (see TWINFOLIO_URL).
 *
 * Styled to match the muted legal corner alongside it.
 */
export function PoweredBy({ className }: { className?: string }) {
  const t = useTranslations("nav");
  return (
    <a
      href={TWINFOLIO_URL}
      target="_blank"
      rel="noreferrer"
      aria-label={t("poweredByAria", { name: TWINFOLIO_NAME })}
      className={cn(
        "text-muted-foreground/60 hover:text-foreground inline-flex items-center justify-center gap-1 text-[11px] transition",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-3" aria-hidden fill="currentColor">
        <path d="M13 2 4.5 13.5H11l-1 8.5 9.5-12.5H12z" />
      </svg>
      {t.rich("poweredBy", {
        name: TWINFOLIO_NAME,
        strong: (chunks) => <span className="font-medium">{chunks}</span>,
      })}
    </a>
  );
}
