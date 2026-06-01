import { cookies } from "next/headers";

import {
  isAdminCookie,
  adminTokenConfigured,
  ADMIN_COOKIE_NAME,
} from "@/lib/auth/admin";
import { getConfigStore } from "@/lib/config/get-store";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminLogin } from "@/components/admin/admin-login";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const unlocked = isAdminCookie(cookieStore.get(ADMIN_COOKIE_NAME)?.value);

  // Auth gate — when locked, show the login form (password → tw_admin cookie),
  // or setup guidance if no ADMIN_TOKEN is configured. Never crashes.
  if (!unlocked) {
    return <AdminLogin hasToken={adminTokenConfigured()} />;
  }

  // Persist sidebar collapse across reloads (same cookie the public shell uses).
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";
  const storeLabel = getConfigStore().label;

  return (
    <AdminShell
      storeLabel={storeLabel}
      defaultOpen={defaultOpen}
      hasToken={adminTokenConfigured()}
    >
      {children}
    </AdminShell>
  );
}
