"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";
import { clearStoredDraft } from "./draft-storage";

/**
 * Subtle "skip the wizard, just show me the demo" escape hatch for the
 * `/welcome` onboarding flow.
 *
 * Sets a long-lived `tw_welcomed` cookie so the home page (`/`) stops
 * auto-redirecting back here, then navigates to `to` (the public site by
 * default; the footer points a developer at "/admin" instead).
 */
export function SkipToDemo({
  className,
  labelKey = "skipToDemo",
  to = "/",
}: {
  className?: string;
  /** i18n key (under "onboarding") for the link text. Defaults to the header's
   *  "Explore the demo instead"; the footer reuses this with "nav.skip". */
  labelKey?: string;
  /** Where to land after setting the cookie. Defaults to the public site ("/");
   *  the footer skip passes "/admin" so a developer drops into their Studio. */
  to?: string;
}) {
  const t = useTranslations("onboarding");
  const router = useRouter();

  function skip() {
    document.cookie = "tw_welcomed=1; path=/; max-age=31536000";
    // Abandoning setup also abandons the autosaved wizard draft — otherwise a
    // later /welcome visit would restore a half-typed session out of nowhere.
    clearStoredDraft();
    router.push(to);
  }

  return (
    <button
      type="button"
      onClick={skip}
      className={cn(
        "text-muted-foreground hover:text-foreground text-sm underline-offset-4 transition-colors hover:underline",
        className,
      )}
    >
      {t(labelKey)}
    </button>
  );
}
