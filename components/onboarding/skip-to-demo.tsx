"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";

/**
 * Subtle "skip the wizard, just show me the demo" escape hatch for the
 * `/welcome` onboarding flow.
 *
 * Sets a long-lived `tw_welcomed` cookie so the home page (`/`) stops
 * auto-redirecting back here, then navigates to the public site so the visitor
 * lands on the live (example) demo.
 */
export function SkipToDemo({ className }: { className?: string }) {
  const t = useTranslations("onboarding");
  const router = useRouter();

  function skip() {
    document.cookie = "tw_welcomed=1; path=/; max-age=31536000";
    router.push("/");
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
      {t("skipToDemo")}
    </button>
  );
}
