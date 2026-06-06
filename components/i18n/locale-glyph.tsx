import { Globe } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The leading glyph for a locale in the language picker: the country's flag
 * (via flag-icons, an SVG sprite — not an emoji) when the locale maps to one
 * home country, or a globe for pan-regional languages (English, Spanish,
 * Arabic, Chinese …) that span many countries. `country` is an ISO 3166-1
 * alpha-2 code (lowercase); omit it for the globe.
 */
export function LocaleGlyph({ country, className }: { country?: string; className?: string }) {
  if (!country) {
    return <Globe className={cn("text-muted-foreground size-[18px] shrink-0", className)} aria-hidden />;
  }
  return (
    <span
      className={cn(
        "fi shrink-0 overflow-hidden rounded-[3px] text-[16px] leading-none shadow-[0_0_0_1px_rgba(0,0,0,0.06)]",
        `fi-${country}`,
        className,
      )}
      aria-hidden
    />
  );
}
