import Link from "next/link";
import { cookies } from "next/headers";
import {
  LayoutDashboard,
  Sparkles,
  User,
  Palette,
  Paintbrush,
  FolderOpen,
  Cpu,
  Gauge,
  Rocket,
  Lock,
} from "lucide-react";
import { isAdminCookie, adminGateMessage, ADMIN_COOKIE_NAME } from "@/lib/auth/admin";
import { getConfigStore } from "@/lib/config/get-store";
import { AdminThemeToggle } from "./theme-toggle";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/onboarding", label: "Onboarding", icon: Sparkles },
  { href: "/admin/identity", label: "Identity", icon: User },
  { href: "/admin/branding", label: "Branding", icon: Palette },
  { href: "/admin/theme", label: "Theme", icon: Paintbrush },
  { href: "/admin/corpus", label: "Corpus", icon: FolderOpen },
  { href: "/admin/models", label: "Models", icon: Cpu },
  { href: "/admin/usage", label: "Usage", icon: Gauge },
  { href: "/admin/deploy", label: "Deploy", icon: Rocket },
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const unlocked = isAdminCookie(cookieStore.get(ADMIN_COOKIE_NAME)?.value);

  if (!unlocked) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Lock className="h-6 w-6 text-muted-foreground" />
        </div>
        <h1 className="text-xl font-semibold">Admin Studio is locked</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{adminGateMessage}</p>
        <Link
          href="/"
          className="mt-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          ← Back to site
        </Link>
      </div>
    );
  }

  const storeLabel = getConfigStore().label;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-0 md:flex-row">
        <aside className="shrink-0 border-b border-border md:min-h-dvh md:w-60 md:border-b-0 md:border-r">
          <div className="flex flex-col gap-4 p-4 md:sticky md:top-0">
            <div className="flex items-center justify-between gap-2">
              <Link href="/admin" className="flex items-center gap-2 font-semibold">
                <Sparkles className="h-4 w-4 text-primary" />
                Studio
              </Link>
              <AdminThemeToggle />
            </div>

            <nav className="flex flex-row flex-wrap gap-1 md:flex-col">
              {NAV.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
            </nav>

            <div className="mt-auto rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
              <div className="font-medium text-foreground">Saving to</div>
              <div className="mt-0.5 break-all">{storeLabel}</div>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-10">{children}</main>
      </div>
    </div>
  );
}
