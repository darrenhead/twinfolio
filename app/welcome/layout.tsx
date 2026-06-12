import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Lock } from "lucide-react";

import { isAdminCookie, ADMIN_COOKIE_NAME } from "@/lib/auth/admin";

export const runtime = "nodejs";

/**
 * Full-screen onboarding shell — deliberately OUTSIDE the admin sidebar chrome.
 * This is the first-run experience: a top stepper + two-pane (form | live
 * preview) body lives inside {children}. The layout's only jobs are to gate on
 * the admin cookie (never crash on a missing token) and provide a minimal
 * full-height canvas.
 */
export default async function WelcomeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const unlocked = isAdminCookie(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  const t = await getTranslations("adminChrome");

  if (!unlocked) {
    return (
      <div className="bg-background mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="bg-muted flex h-14 w-14 items-center justify-center rounded-full">
          <Lock className="text-muted-foreground h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold">{t("welcomeGate.title")}</h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {t("welcomeGate.lockedBody")}
        </p>
        {/* Primary action goes to the real login form — "/" can't unlock anything. */}
        <Link
          href="/admin"
          className="text-primary mt-2 text-sm font-medium underline-offset-4 hover:underline"
        >
          {t("welcomeGate.signIn")}
        </Link>
        <Link
          href="/"
          className="text-muted-foreground text-sm font-medium underline-offset-4 hover:underline"
        >
          {t("welcomeGate.backToSite")}
        </Link>
      </div>
    );
  }

  return <div className="bg-background min-h-dvh">{children}</div>;
}
