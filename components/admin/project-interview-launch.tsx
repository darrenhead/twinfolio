"use client";

import Link from "next/link";
import { Mic } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

/**
 * "Interview about this" launcher — a compact action button mounted per project
 * row in the Projects editor. It links to the self-interview scoped to ONE
 * project (`/interview?project=<slug>`), so the twin asks specifically about
 * that project and the captured notes save straight into it.
 *
 * Standalone by design (B3 mounts it inline in the project row actions); it
 * carries no project state of its own — just the slug to scope to and the name
 * to label with. Navigation is a plain link (server-safe, no client state),
 * matching the interview's `?mode=` link entry points.
 */
export function ProjectInterviewLaunch({
  slug,
  name,
  variant = "outline",
}: {
  /** Project slug — becomes `?project=<slug>`. Validated server-side on the
   *  interview page (an unknown slug just runs the interview unscoped). */
  slug: string;
  /** Project name — for the accessible label/tooltip. */
  name: string;
  /** Button emphasis — `default` (primary) when it's the header's lead action,
   *  `outline` when it sits inline among other secondary controls. */
  variant?: "default" | "outline";
}) {
  const t = useTranslations("adminKnowledge");
  return (
    <Button
      asChild
      type="button"
      variant={variant}
      size="sm"
      title={t("interviewAbout", { name })}
    >
      <Link href={`/interview?project=${encodeURIComponent(slug)}`}>
        <Mic className="size-3.5" aria-hidden />
        {t("interviewAboutThis")}
      </Link>
    </Button>
  );
}
