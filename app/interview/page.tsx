import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";

import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { hasOpenRouter } from "@/lib/ai/openrouter";
import {
  ADMIN_COOKIE_NAME,
  adminTokenConfigured,
  isAdminCookie,
} from "@/lib/auth/admin";
import { AdminLogin } from "@/components/admin/admin-login";
import { InterviewExperience } from "@/components/interview/interview-experience";
import type { InterviewMode } from "@/lib/interview/types";

// Reads server config + the admin cookie + provider keys.
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Interview",
  robots: { index: false, follow: false },
};

/**
 * The owner self-interview surface. Admin-gated (same posture as /admin): when
 * locked it shows the password wall instead of the interview. The twin then
 * interviews the owner by voice (Gemini Live) or text, and the result distils
 * into the corpus.
 */
export default async function InterviewPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; project?: string }>;
}) {
  const cookieStore = await cookies();
  const unlocked = isAdminCookie(cookieStore.get(ADMIN_COOKIE_NAME)?.value);
  if (!unlocked) {
    return <AdminLogin hasToken={adminTokenConfigured()} />;
  }

  if (!config.interview.enabled) {
    const t = await getTranslations("interview");
    return (
      <div className="bg-background flex h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-lg font-semibold">{t("disabled.heading")}</h1>
        <p className="text-muted-foreground max-w-sm text-sm">
          {t.rich("disabled.description", {
            code: (chunks) => <code className="font-mono">{chunks}</code>,
          })}
        </p>
        <Link href="/" className="text-primary text-sm hover:underline">
          {t("disabled.backToSite")}
        </Link>
      </div>
    );
  }

  const sp = await searchParams;
  const mode: InterviewMode | undefined =
    sp.mode === "voice" ? "voice" : sp.mode === "text" ? "text" : undefined;

  // Optional project scope: `?project=<slug>` narrows the interview to one
  // project (tailored prompt + pre-set save target). Validate the slug against
  // config.projects; an unknown slug is silently omitted so the interview just
  // runs unscoped (graceful degrade — never a hard error).
  const scoped = sp.project ? config.projects.find((p) => p.slug === sp.project) : undefined;
  const projectScope = scoped ? { slug: scoped.slug, name: scoped.name } : undefined;

  return (
    <InterviewExperience
      name={config.persona.name}
      hasOpenRouter={hasOpenRouter()}
      hasGemini={Boolean(resolveGeminiApiKey())}
      voiceEnabled={config.interview.voiceEnabled}
      liveModel={config.interview.liveModel}
      voiceLanguage={config.interview.voiceLanguage}
      avatarUrl={config.persona.avatar}
      defaultMode={mode}
      projectScope={projectScope}
    />
  );
}
