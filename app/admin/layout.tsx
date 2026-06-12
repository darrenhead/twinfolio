import { cookies, headers } from "next/headers";

import {
  isAdminCookie,
  adminTokenConfigured,
  ADMIN_COOKIE_NAME,
} from "@/lib/auth/admin";
import { getConfigStore } from "@/lib/config/get-store";
import { githubAuthFromCookie } from "@/lib/config/github-auth";
import { resolveBrandMark } from "@/lib/brand";
import { canWriteEnv } from "@/lib/keys/env-file";
import { uploadAccept } from "@/lib/rag/corpus-formats";
import { canWriteCorpus } from "@/lib/rag/corpus-store";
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
  // Resolve the EFFECTIVE store (Connect-GitHub cookie > env git-mode > local
  // files) so the "Saving to" pill matches where saves actually land.
  const auth = githubAuthFromCookie((await headers()).get("cookie"));
  const store = getConfigStore(auth);
  const storeLabel = store.label;
  const cfg = await store.readConfig();
  // Gate the New launcher's content actions to a writable corpus (same checks
  // the Knowledge header uses), so it degrades on read-only/git-mode setups.
  const canWrite = canWriteCorpus();
  const upload = uploadAccept(canWriteEnv());

  return (
    <AdminShell
      storeLabel={storeLabel}
      defaultOpen={defaultOpen}
      hasToken={adminTokenConfigured()}
      brand={resolveBrandMark(cfg.site, cfg.persona)}
      avatar={cfg.persona.avatar}
      ownerName={cfg.persona.name}
      canWrite={canWrite}
      upload={upload}
    >
      {children}
    </AdminShell>
  );
}
