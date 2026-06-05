import Link from "next/link";
import { ArrowRight, Maximize2, Sparkles } from "lucide-react";

import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";
import { listCorpus, canWriteCorpus } from "@/lib/rag/corpus-store";
import { CorpusTable } from "@/components/admin/corpus-table";

export const runtime = "nodejs";

/**
 * Knowledge → Documents tab. The data table leads (it's the working surface —
 * upload / edit / index); the twin-map visualization moves behind a launcher
 * that opens it full-screen (/admin/knowledge/map) so it gets real estate
 * instead of crowding the table. Title + tab bar live in the layout.
 */
export default async function KnowledgeDocumentsPage() {
  const files = await listCorpus();
  const canWrite = canWriteCorpus();
  const backend = config.rag.backend;
  // PDFs only ground answers under File Search, and only upload to the dev
  // filesystem (the Blob path skips them). Advertise PDF uploads only where
  // they actually work, so we never promise indexing that won't happen.
  const allowPdf = backend === "filesearch" && canWriteEnv();

  const hasMappableData = files.length > 0 || config.projects.length > 0;

  return (
    <div className="space-y-6">
      {/* Your data — the primary working surface, first. */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold">Your data</h2>
          <p className="text-muted-foreground mt-0.5 text-sm">
            Upload documents, import a page from the web, or write a note. Open any item to edit it.
          </p>
        </div>
        <CorpusTable files={files} canWrite={canWrite} backend={backend} allowPdf={allowPdf} />
        <p className="text-muted-foreground/80 px-1 text-xs">
          Changed your data?{" "}
          <Link
            href="/admin/settings/keys"
            className="text-foreground inline-flex items-center gap-1 underline-offset-2 hover:underline"
          >
            Re-index in Settings
            <ArrowRight className="size-3" aria-hidden />
          </Link>{" "}
          to refresh your twin&rsquo;s memory. (The editor can also re-index for you on save.)
        </p>
      </section>

      {/* Twin map — secondary; opens full-screen for room to explore. */}
      {hasMappableData ? (
        <Link
          href="/admin/knowledge/map"
          className="group border-border bg-card hover:border-primary/50 hover:bg-accent/40 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors"
        >
          <span className="flex items-center gap-3">
            <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <span>
              <span className="text-foreground block text-sm font-medium">Your twin, mapped</span>
              <span className="text-muted-foreground block text-xs">
                See how your documents, topics, projects, and tags connect — full screen.
              </span>
            </span>
          </span>
          <span className="text-muted-foreground group-hover:text-foreground inline-flex shrink-0 items-center gap-1.5 text-sm transition-colors">
            <Maximize2 className="size-4" aria-hidden />
            Explore
          </span>
        </Link>
      ) : null}
    </div>
  );
}
