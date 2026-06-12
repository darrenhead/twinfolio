// ─────────────────────────────────────────────────────────────────────────────
// POST /api/interview/save — distil an interview transcript into first-person
// notes, then MERGE them into the single canonical profile (profile.md) so the
// twin keeps one consistent source of truth, and re-index.
//
// Why canonical (not one file per interview): separate per-interview files
// accumulate CONTRADICTIONS — answer X today, Y next week, and retrieval can
// surface either. Instead we reconcile each new interview into profile.md, with
// newer statements winning on conflict (see lib/interview/distill mergeIntoProfile).
// The raw per-session notes are archived to a NON-indexed dir so nothing is lost.
//
// Mirrors app/api/corpus/provision/route.ts: shared poll/store helpers from
// lib/rag/file-search-index (2s/5-min poll, multimodal store create/reuse,
// persistStoreName), and dev-write-to-contentDir vs prod-stage-to-tmpdir()
// pattern (prod fs is read-only, so we stage to tmp and index THAT, returning
// the markdown so the client can commit it).
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

import { isAdminRequest } from "@/lib/auth/admin";
import { isSameOrigin } from "@/lib/auth/same-origin";
import { config } from "@/lib/config";
import { getConfigStore } from "@/lib/config/get-store";
import { githubAuthFromCookie } from "@/lib/config/github-auth";
import {
  classifyTarget,
  distillTranscript,
  mergeIntoProfile,
  suggestProfileUpdates,
} from "@/lib/interview/distill";
import { buildGlossary, normalizeProperNouns } from "@/lib/interview/glossary";
import { isValidLanguageCode, languageNameForCode } from "@/lib/interview/languages";
import { enrichmentCost } from "@/lib/interview/pricing";
import { withInterviewPersonaName } from "@/lib/interview/prompts";
import type {
  RoutePlan,
  RouteProject,
  RouteTarget,
  SaveRequest,
  SaveResult,
} from "@/lib/interview/types";
import { canWriteEnv } from "@/lib/keys/env-file";
import { mimeTypeForPath } from "@/lib/rag/corpus-formats";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { SAMPLE_SENTINEL } from "@/lib/rag/example-corpus";
import {
  corpusDisplayName,
  deleteDocsByDisplayNames,
  getOrCreateStore,
  persistStoreName,
  waitForOperation,
} from "@/lib/rag/file-search-index";
import { buildLocalIndex } from "@/lib/rag/local-index";
import { canWriteVectors } from "@/lib/rag/vectors-file";
import { corpusFileExists, readCorpusFile, writeCorpusFile } from "@/lib/rag/corpus-store";

/** The single canonical first-person profile every interview merges into. */
const PROFILE_FILENAME = "profile.md";

/** Non-indexed dir (dotfile → skipped by the indexer + admin file list) where
 *  raw per-session notes are kept, so merging never loses an individual session. */
const ARCHIVE_DIR = ".interview-history";

// Distil → write → index can run long (the upload op is polled). Keep parity
// with the provision route's runtime budget. The poll/store/de-dup helpers are
// the SHARED ones from lib/rag/file-search-index (same code path as provision
// and upload — so a store created here gets the multimodal embedding model too).
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Pull a plain-text title from the distilled markdown's first H1 ("# …"). The
 * distil prompt always opens with one summarizing the session, so this yields a
 * readable, descriptive name (e.g. "Building Twinfolio") instead of a timestamp.
 * Returns "" when there's no usable heading.
 */
function titleFromMarkdown(md: string): string {
  for (const line of md.split("\n")) {
    const m = /^#\s+(.+?)\s*$/.exec(line);
    if (m) return m[1].replace(/[#*_`]/g, "").trim();
  }
  return "";
}

/** Slug a title to a filesystem-safe base (no extension); "interview" if empty. */
function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/g, "") || "interview"
  );
}

/**
 * Choose a readable, UNIQUE `.md` filename from a title. Slugs the title, then
 * disambiguates against existing corpus files with a numeric suffix — so a new
 * interview never silently overwrites earlier notes (corpusFileExists merges the
 * bundled content dir with Blob, so this is safe in dev and prod alike).
 */
async function chooseFilename(title: string): Promise<string> {
  const slug = slugify(title);
  let candidate = `${slug}.md`;
  for (let n = 2; n < 1000 && (await corpusFileExists(candidate)); n += 1) {
    candidate = `${slug}-${n}.md`;
  }
  return candidate;
}

/**
 * Best-effort: keep the raw per-session distilled notes in a NON-indexed archive
 * dir (a dotfile dir, so the indexer and admin file list both skip it) — so
 * merging a session into the canonical profile never loses the original. Dev fs
 * only; silently skipped on read-only / Blob hosts.
 */
function archiveSession(contentDir: string, title: string, notes: string): void {
  try {
    const dir = join(contentDir, ARCHIVE_DIR);
    mkdirSync(dir, { recursive: true });
    const slug = slugify(title);
    let name = `${slug}.md`;
    for (let n = 2; n < 1000 && existsSync(join(dir, name)); n += 1) name = `${slug}-${n}.md`;
    writeFileSync(join(dir, name), notes, "utf8");
  } catch (err) {
    console.warn("[api/interview/save] session archive skipped:", err);
  }
}

/**
 * Existing projects (slug + name) the interview can route to. Sentinel-tagged
 * example projects — their `project-<slug>.md` still carries the shipped DEMO
 * marker — are excluded, so a fresh clone never offers Lena's sample projects
 * ("The Predictive Mind", …) as save targets. Best-effort.
 */
async function readRouteProjects(): Promise<RouteProject[]> {
  try {
    const cfg = await getConfigStore().readConfig();
    const out: RouteProject[] = [];
    for (const p of cfg.projects) {
      const doc = await readCorpusFile(`project-${p.slug}.md`).catch(() => null);
      if (doc && doc.includes(SAMPLE_SENTINEL)) continue;
      out.push({ slug: p.slug, name: p.name });
    }
    return out;
  } catch (err) {
    console.warn("[api/interview/save] couldn't read projects:", err);
    return [];
  }
}

/** First prose sentence of the notes (skipping headings), for a project blurb. */
function blurbFromNotes(notes: string): string {
  for (const line of notes.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    return t.replace(/[*_`]/g, "").slice(0, 200);
  }
  return "";
}

/**
 * Scaffold a config `projects[]` record for a brand-new project routed in from
 * an interview, so it shows in the portfolio grid + Identity editor (its rich
 * prose lives in `project-<slug>.md`). Best-effort and idempotent by slug; a
 * failure (read-only host, GitHub mode without env) never blocks the corpus save.
 */
async function scaffoldProjectRecord(slug: string, name: string, notes: string): Promise<void> {
  try {
    const store = getConfigStore();
    const cfg = await store.readConfig();
    if (cfg.projects.some((p) => p.slug === slug)) return;
    const description = blurbFromNotes(notes) || `${name} — captured from an interview.`;
    await store.writeConfig({
      ...cfg,
      projects: [...cfg.projects, { slug, name, description, tags: [], status: "wip" as const }],
    });
  } catch (err) {
    console.warn("[api/interview/save] project record scaffold skipped:", err);
  }
}

/**
 * Apply owner-approved identity updates (role / short bio) to config — the
 * confirmed half of the suggest-and-confirm bridge. Best-effort; a failure never
 * blocks the corpus save. Only non-empty patch fields are written.
 */
async function applyProfileUpdates(patch: { role?: string; shortBio?: string }): Promise<void> {
  try {
    const store = getConfigStore();
    const cfg = await store.readConfig();
    const persona = { ...cfg.persona };
    if (typeof patch.role === "string" && patch.role.trim()) persona.role = patch.role.trim();
    if (typeof patch.shortBio === "string" && patch.shortBio.trim()) {
      persona.shortBio = patch.shortBio.trim();
    }
    await store.writeConfig({ ...cfg, persona });
  } catch (err) {
    console.warn("[api/interview/save] identity update skipped:", err);
  }
}

/**
 * POST /api/interview/save
 *
 * Request: SaveRequest { transcript: TranscriptEntry[], title?, mode? }.
 * Response: SaveResult { ok, file?, indexed?, storeName?, reused?, distilledChars?,
 *           enrichmentTokens?, enrichmentUsd?, markdown?, note?, error? }.
 *
 * Distils the transcript to first-person markdown, then merges it into the
 * canonical profile.md (newer wins on conflict) — or seeds it on the first run —
 * and re-indexes (local rebuild, or a de-duplicated File Search re-upload). The
 * raw session is archived to a non-indexed dir, and the resulting profile markdown
 * is always returned so the client can persist/commit it even when indexing is
 * skipped or the filesystem is read-only. If the merge can't run, it falls back
 * to a standalone descriptive file rather than risk clobbering the profile.
 */
export async function POST(req: Request): Promise<NextResponse> {
  if (!isAdminRequest(req)) {
    return NextResponse.json({ error: "admin_locked" }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as Partial<SaveRequest>;
    const transcript = Array.isArray(body.transcript) ? body.transcript : [];
    const hasContent = transcript.some((t) => t?.text && t.text.trim().length > 0);
    if (!hasContent) {
      return NextResponse.json({ error: "empty_transcript" }, { status: 400 });
    }
    // Bound the owner-supplied transcript before it reaches the model / fs.
    const totalChars = transcript.reduce((n, t) => n + (t?.text?.length ?? 0), 0);
    if (transcript.length > 500 || totalChars > 200_000) {
      return NextResponse.json({ error: "transcript_too_large" }, { status: 413 });
    }

    // Optional project scope (from `/interview?project=<slug>`): validate the
    // client-supplied slug against config.projects. When valid, the save target
    // is PRE-SET to that project and classification is skipped (the target is
    // already known). An unknown/absent scope falls through to the classify path.
    const scopedProject =
      typeof body.projectScope?.slug === "string"
        ? config.projects.find((p) => p.slug === body.projectScope?.slug)
        : undefined;

    // Optional owner-supplied DRAFT identity. Onboarding runs the interview
    // BEFORE the first real save, while config.persona is still the shipped
    // example ("Dr. Lena Hoffmann") — so when the request carries the owner's
    // draft name (either a flat `personaName` or the `persona.name` shape the
    // turn/token routes already accept), every distill/merge/classify prompt
    // speaks about the real owner instead of the sample identity. Owner-gated +
    // same-origin, so honoring it is safe; absent → config.persona.name as before.
    const rawPersona = body as Partial<SaveRequest> & {
      personaName?: unknown;
      persona?: { name?: unknown };
    };
    const draftName =
      typeof rawPersona.personaName === "string" && rawPersona.personaName.trim()
        ? rawPersona.personaName.trim()
        : typeof rawPersona.persona?.name === "string" && rawPersona.persona.name.trim()
          ? rawPersona.persona.name.trim()
          : "";

    // Dry run: classify only (no distill, no write) so the review screen can
    // preselect where to save, list the projects, and surface optional identity
    // updates (role/bio) for the owner to confirm. A project-scoped interview
    // skips classification — its target is known — but the client also skips the
    // dry-run, so this is just defense-in-depth.
    if (body.dryRun) {
      if (scopedProject) {
        const projects = await readRouteProjects();
        const plan: RoutePlan = {
          ok: true,
          suggestion: { kind: "project", slug: scopedProject.slug },
          projects,
          profileSuggestions: [],
        };
        return NextResponse.json(plan);
      }
      const projects = await readRouteProjects();
      const [suggestion, profileSuggestions] = await withInterviewPersonaName(draftName, () =>
        Promise.all([
          classifyTarget(transcript, projects),
          suggestProfileUpdates(transcript, {
            role: config.persona.role,
            shortBio: config.persona.shortBio,
          }),
        ]),
      );
      const plan: RoutePlan = { ok: true, suggestion, projects, profileSuggestions };
      return NextResponse.json(plan);
    }

    // Distil this session in the language it was conducted in (voice carries a
    // BCP-47 code; text passes "" → the model keeps the transcript's language).
    // The draft-persona wrap keeps the distil prompt speaking about the real
    // owner, not the pre-save example persona.
    const rawLang = typeof body.language === "string" ? body.language.trim() : "";
    const languageName = isValidLanguageCode(rawLang) ? languageNameForCode(rawLang) : "";
    const { markdown: newNotes } = await withInterviewPersonaName(draftName, () =>
      distillTranscript(transcript, { languageName }),
    );

    // Per-session topic — used for the archive name and the standalone fallback.
    const title = (body.title ?? "").trim() || titleFromMarkdown(newNotes);

    // ── Resolve where this lands ─────────────────────────────────────────────
    // A valid project scope pins the target to that project (skipping classify);
    // otherwise honor the review-screen choice (default profile).
    const target: RouteTarget = scopedProject
      ? { kind: "project", slug: scopedProject.slug }
      : (body.target ?? { kind: "profile" });
    const projects = await readRouteProjects();
    let targetFile = PROFILE_FILENAME;
    let docLabel: string | undefined;
    let newProject: { slug: string; name: string } | null = null;
    if (target.kind === "project") {
      const proj = projects.find((p) => p.slug === target.slug);
      if (proj) {
        targetFile = `project-${proj.slug}.md`;
        docLabel = proj.name;
      }
      // Unknown slug → fall through to the profile (safe default).
    } else if (target.kind === "new-project" && target.name.trim()) {
      const name = target.name.trim();
      const slug = slugify(name);
      if (slug && slug !== "interview") {
        targetFile = `project-${slug}.md`;
        docLabel = name;
        newProject = { slug, name };
      }
    }

    // ── Reconcile into the target doc ────────────────────────────────────────
    // If the doc exists, merge the new notes in (newer wins on conflict) so it
    // never holds contradictory answers. If not, these notes seed it. If the
    // merge can't run (no brain / error), fall back to a standalone descriptive
    // file rather than clobber the existing doc.
    //
    // A sentinel-tagged target is treated as NON-EXISTENT: on a fresh clone
    // profile.md is still the shipped example ("Dr. Lena Hoffmann"), and merging
    // the owner's first interview INTO it would blend her fictional bio into
    // their canonical profile — and strip the sentinel the first-save cleanup
    // needs to delete the sample. Skipping the merge writes the distilled notes
    // as a fresh document instead (the sample file is removed on the first real
    // config save).
    const readDoc = await readCorpusFile(targetFile);
    const existingDoc = readDoc && readDoc.includes(SAMPLE_SENTINEL) ? null : readDoc;
    let outFile = targetFile;
    let outMarkdown = newNotes;
    let merged = false;
    if (existingDoc && existingDoc.trim().length > 0) {
      const res = await withInterviewPersonaName(draftName, () =>
        mergeIntoProfile(existingDoc, newNotes, { languageName, docLabel }),
      );
      if (res) {
        outMarkdown = res.markdown;
        merged = true;
      } else {
        outFile = await chooseFilename(title);
      }
    }

    // Proper-noun fidelity: snap the owner's coined names back to the spelling in
    // their config (e.g. a product "Autousers" the model split into "Auto Users")
    // BEFORE these notes become the corpus. Deterministic, no model.
    const glossary = buildGlossary({
      ownerName: draftName || config.persona.name,
      projects: config.projects.map((p) => ({ name: p.name, slug: p.slug, tags: p.tags ?? [] })),
      corpus: existingDoc ?? "",
    });
    outMarkdown = normalizeProperNouns(outMarkdown, glossary);

    const canonical = outFile === targetFile;

    // New project routed in → scaffold its config record (best-effort) so it
    // shows in the portfolio grid; its prose lives in project-<slug>.md.
    if (newProject && canonical) {
      await scaffoldProjectRecord(newProject.slug, newProject.name, newNotes);
    }

    // Owner-approved identity updates (role/bio) from the review screen.
    if (body.applyProfile && (body.applyProfile.role || body.applyProfile.shortBio)) {
      await applyProfileUpdates(body.applyProfile);
    }

    // Cost/usage reflect the doc we actually embed.
    const distilledChars = outMarkdown.length;
    const cost = enrichmentCost(distilledChars);

    /** Human note describing what happened to the corpus, reused per backend. */
    const where = docLabel ? `your “${docLabel}” notes` : "your profile";
    const action = merged
      ? `Updated ${where}`
      : canonical
        ? newProject
          ? `Created ${where}`
          : `Started ${where}`
        : `Saved as ${outFile}`;

    // ── Local backend: persist to the corpus store (Vercel Blob in prod →
    //    updatable with NO redeploy; content/ in dev) and rebuild the index. No
    //    File Search store involved.
    if (config.rag.backend === "local") {
      const base: SaveResult = {
        ok: true,
        file: outFile,
        distilledChars,
        enrichmentTokens: cost.tokens,
        enrichmentUsd: cost.usd,
        markdown: outMarkdown,
      };
      if (!canWriteVectors()) {
        return NextResponse.json({
          ...base,
          indexed: false,
          note: "Saved the notes, but this host can't write the index. Add Vercel Blob (set BLOB_READ_WRITE_TOKEN) to index without a redeploy, or commit the returned markdown to content/ — the index rebuilds automatically at deploy time.",
        });
      }
      try {
        await writeCorpusFile(outFile, outMarkdown);
        // Keep the raw session (dev fs only) so the merge never loses it.
        if (canWriteEnv()) {
          archiveSession(resolve(process.cwd(), config.rag.contentDir), title, newNotes);
        }
        const r = await buildLocalIndex();
        return NextResponse.json({
          ...base,
          indexed: true,
          note: `${action} — re-embedded ${r.chunkCount} chunk${
            r.chunkCount === 1 ? "" : "s"
          } total${r.where === "blob" ? " (Vercel Blob)" : ""}.`,
        });
      } catch (err) {
        console.error("[api/interview/save] local index failed:", err);
        return NextResponse.json({
          ...base,
          indexed: false,
          note: "Distilled and saved, but local indexing failed — check the server logs and try again.",
        });
      }
    }

    // ── File Search backend: write the file (content/ in dev, tmp in prod) so it
    //    can be uploaded to the managed store. The markdown is returned so the
    //    client can commit it (it won't persist on the host between deploys).
    const writable = canWriteEnv();
    let absPath: string;
    let relPathForResponse: string;

    if (writable) {
      const contentDir = resolve(process.cwd(), config.rag.contentDir);
      mkdirSync(contentDir, { recursive: true });
      absPath = join(contentDir, outFile);
      // Defense-in-depth: outFile is already a safe single component, but never
      // let the resolved path escape the content dir even if that changes.
      if (resolve(absPath) !== absPath || !resolve(absPath).startsWith(contentDir + sep)) {
        return NextResponse.json({ error: "bad_filename" }, { status: 400 });
      }
      writeFileSync(absPath, outMarkdown, "utf8");
      archiveSession(contentDir, title, newNotes);
      relPathForResponse = relative(process.cwd(), absPath);
    } else {
      absPath = join(tmpdir(), outFile);
      writeFileSync(absPath, outMarkdown, "utf8");
      relPathForResponse = outFile;
    }

    // No Gemini key → keep the distilled notes; just skip indexing.
    const apiKey = resolveGeminiApiKey();
    if (!apiKey) {
      const result: SaveResult = {
        ok: true,
        file: relPathForResponse,
        indexed: false,
        distilledChars,
        enrichmentTokens: cost.tokens,
        enrichmentUsd: cost.usd,
        markdown: outMarkdown,
        note: "connect Gemini to index",
      };
      return NextResponse.json(result);
    }

    // Index into File Search. Wrapped so an indexing failure never loses the
    // distilled markdown — we still return ok with indexed:false.
    try {
      const ai = new GoogleGenAI({ apiKey });

      // Reuse an already-provisioned store so repeat saves index into it instead
      // of leaking fresh, orphaned, billable stores. getOrCreateStore is the
      // SAME helper the provision/upload routes use — a new store gets the
      // multimodal embedding model (so images ground later, not text-only
      // forever) — and persistStoreName makes it live in this process plus
      // .env.local (dev) and twinfolio.json (so a retry or an upload right
      // after this save can't race a duplicate store into existence).
      const { storeName, created } = await getOrCreateStore(
        ai,
        `${config.site.name}-corpus`,
        config.rag.storeName,
      );
      if (!storeName) {
        throw new Error("The File Search store was created but returned no name.");
      }
      const reused = !created;
      if (created) {
        await persistStoreName(storeName, githubAuthFromCookie(req.headers.get("cookie")));
      }

      // Upload under the SAME displayName a full provision would use for this
      // file (repo-relative when it lives in content/), so replace-by-name
      // de-dups across both paths; tmp-staged prod files keep the bare name.
      const displayName = writable ? corpusDisplayName(absPath) : outFile;

      // Canonical re-upload: drop the previous doc first (under both the
      // current and the legacy bare displayName) so the store keeps ONE copy.
      // File Search uploads are additive, so without this the profile would
      // pile up duplicate, increasingly-stale versions.
      if (canonical && reused) {
        await deleteDocsByDisplayNames(ai, storeName, [...new Set([outFile, displayName])]);
      }

      const op = await ai.fileSearchStores.uploadToFileSearchStore({
        fileSearchStoreName: storeName,
        file: absPath,
        config: { displayName, mimeType: mimeTypeForPath(absPath) },
      });
      await waitForOperation(ai, op);

      const note = writable
        ? `${action} and indexed into your ${reused ? "existing " : "new "}store.`
        : `${action}, but the file won't persist in prod — commit the returned markdown.`;

      const result: SaveResult = {
        ok: true,
        file: relPathForResponse,
        indexed: true,
        storeName,
        reused,
        distilledChars,
        enrichmentTokens: cost.tokens,
        enrichmentUsd: cost.usd,
        markdown: outMarkdown,
        note,
      };
      return NextResponse.json(result);
    } catch (indexErr) {
      console.error("[api/interview/save] indexing failed:", indexErr);
      const result: SaveResult = {
        ok: true,
        file: relPathForResponse,
        indexed: false,
        distilledChars,
        enrichmentTokens: cost.tokens,
        enrichmentUsd: cost.usd,
        markdown: outMarkdown,
        note: "Distilled and saved, but indexing failed — check the server logs and try saving again.",
      };
      return NextResponse.json(result);
    }
  } catch (err) {
    console.error("[api/interview/save] save failed:", err);
    return NextResponse.json(
      { error: "save_failed", message: "Couldn't complete the save. Check the server logs." },
      { status: 502 },
    );
  }
}
