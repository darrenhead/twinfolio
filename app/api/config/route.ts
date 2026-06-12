import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/auth/admin";
import { twinfolioConfigSchema, type TwinfolioConfig } from "@/lib/config/schema";
import { getConfigStore, storePublishes } from "@/lib/config/get-store";
import { githubAuthFromCookie } from "@/lib/config/github-auth";
import { isUnconfigured } from "@/lib/config/is-default";
import { canWriteEnv } from "@/lib/keys/env-file";
import { hasOpenRouter } from "@/lib/ai/openrouter";
import { removeExampleCorpus } from "@/lib/rag/example-corpus";
import { buildLocalIndex } from "@/lib/rag/local-index";
import { canWriteVectors } from "@/lib/rag/vectors-file";

export const runtime = "nodejs";

/** GET /api/config — current config (admin-gated). */
export async function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  try {
    const auth = githubAuthFromCookie(req.headers.get("cookie"));
    const store = getConfigStore(auth);
    const config = await store.readConfig();
    return NextResponse.json({ config, store: store.label, publishes: storePublishes(auth) });
  } catch (err) {
    return NextResponse.json(
      { error: "read_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

/** PUT /api/config — validate + persist the full config (admin-gated). */
export async function PUT(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = twinfolioConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_failed", issues: parsed.error.issues },
      { status: 422 },
    );
  }

  try {
    const auth = githubAuthFromCookie(req.headers.get("cookie"));
    const store = getConfigStore(auth);

    // First-real-save detection: read the CURRENT on-disk config BEFORE writing.
    // The shipped clone carries the example persona ("Dr. Lena Hoffmann"); when
    // the owner transitions from that to a real identity, the sample corpus must
    // go (else the twin keeps grounding on Lena). Best-effort — a read failure
    // must not block the save.
    let current: TwinfolioConfig | null = null;
    try {
      current = await store.readConfig();
    } catch {
      current = null;
    }

    await store.writeConfig(parsed.data);

    // Fires exactly once, on the first real save from onboarding (local FS only,
    // never on a GitHub-publishing store or in production) — NOT on ordinary
    // admin edits, which already carry a real persona (isUnconfigured(current)
    // is false). canWriteEnv() also guards inside removeExampleCorpus().
    let removedSample = false;
    let reindexed = false;
    if (current && isUnconfigured(current) && !isUnconfigured(parsed.data) && canWriteEnv()) {
      removedSample = removeExampleCorpus().removed.length > 0;
      // The cleanup above also dropped content/.vectors.json — which, by this
      // point in onboarding, may be the OWNER'S freshly built index (the corpus
      // step indexes BEFORE this first real save). Rebuild it right away so
      // retrieval never silently goes to zero the moment setup finishes:
      // buildLocalIndex's sentinel filter already excludes the example files,
      // so the rebuilt index is exactly the owner's own content. Best-effort —
      // a failed rebuild logs a warning and never fails the save.
      if (parsed.data.rag.backend === "local" && hasOpenRouter() && canWriteVectors()) {
        try {
          await buildLocalIndex();
          reindexed = true;
        } catch (err) {
          console.warn("[api/config] post-cleanup re-index failed:", err);
        }
      }
    }

    return NextResponse.json({ ok: true, store: store.label, removedSample, reindexed });
  } catch (err) {
    return NextResponse.json(
      { error: "write_failed", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
