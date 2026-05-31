import Link from "next/link";
import { cookies } from "next/headers";
import { Lock } from "lucide-react";

import {
  isAdminCookie,
  adminGateMessage,
  ADMIN_COOKIE_NAME,
} from "@/lib/auth/admin";
import { getConfigStore } from "@/lib/config/get-store";
import { AdminShell } from "@/components/admin/admin-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const unlocked = isAdminCookie(cookieStore.get(ADMIN_COOKIE_NAME)?.value);

  // Auth gate — never crash on a missing token; show the notice instead.
  if (!unlocked) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Lock className="h-6 w-6 text-muted-foreground" />
        </div>
        <h1 className="text-xl font-semibold">Admin Studio is locked</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {adminGateMessage}
        </p>
        <Link
          href="/"
          className="mt-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          ← Back to site
        </Link>
      </div>
    );
  }

  // Persist sidebar collapse across reloads (same cookie the public shell uses).
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";
  const storeLabel = getConfigStore().label;

  return (
    <AdminShell storeLabel={storeLabel} defaultOpen={defaultOpen}>
      {children}
    </AdminShell>
  );
}
