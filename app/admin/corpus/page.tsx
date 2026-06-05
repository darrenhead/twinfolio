import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";
import { listCorpus, readCorpusDocs, canWriteCorpus } from "@/lib/rag/corpus-store";
import { buildCorpusGraph } from "@/lib/corpus/graph";
import { CorpusGraph } from "@/components/admin/corpus-graph";
import { CorpusTable } from "@/components/admin/corpus-table";

export const runtime = "nodejs";

export default async function CorpusPage() {
  const [files, textDocs] = await Promise.all([listCorpus(), readCorpusDocs()]);
  const textByName = new Map(textDocs.map((d) => [d.name, d.text]));
  const canWrite = canWriteCorpus();
  const backend = config.rag.backend;
  // PDFs only ground answers under File Search, and only upload to the dev
  // filesystem (the Blob path skips them). Advertise PDF uploads only where
  // they actually work, so we never promise indexing that won't happen.
  const allowPdf = backend === "filesearch" && canWriteEnv();

  const graph = buildCorpusGraph({
    ownerName: config.persona.name,
    docs: files.map((f) => ({ name: f.name, ext: f.ext, text: textByName.get(f.name) ?? null })),
    projects: config.projects.map((p) => ({
      slug: p.slug,
      name: p.name,
      tags: p.tags ?? [],
      status: p.status,
      description: p.description,
    })),
  });

  // Worth drawing once there's more than just the owner + a single thread.
  const showGraph = graph.nodes.length > 2;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Corpus</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          The memories your twin is built from — documents, interviews, and notes. Everything here
          grounds its answers.
        </p>
      </header>

      {/* The twin map */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Sparkles className="text-primary size-4" aria-hidden />
              Your twin, mapped
            </h2>
            <p className="text-muted-foreground mt-0.5 text-sm">
              How your memories connect — documents, the topics inside them, projects, and shared
              tags. Drag to explore; click a node to open it.
            </p>
          </div>
        </div>
        {showGraph ? (
          <CorpusGraph graph={graph} />
        ) : (
          <div className="bg-muted/20 flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 text-center">
            <Sparkles className="text-muted-foreground/50 size-7" aria-hidden />
            <p className="text-foreground mt-3 text-sm font-medium">Your map grows as you add memories</p>
            <p className="text-muted-foreground mt-1 max-w-sm text-sm">
              Add a document or interview your twin, and the connections we learn about you will be
              drawn here.
            </p>
          </div>
        )}
      </section>

      {/* The data */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold">Your data</h2>
          <p className="text-muted-foreground mt-0.5 text-sm">
            Upload documents, import a page from the web, or write a note. Open any item to edit it.
          </p>
        </div>
        <CorpusTable files={files} canWrite={canWrite} backend={backend} allowPdf={allowPdf} />
        <p className="text-muted-foreground/80 px-1 text-xs">
          Changed your data? {" "}
          <Link href="/admin/settings" className="text-foreground inline-flex items-center gap-1 underline-offset-2 hover:underline">
            Re-index in Settings
            <ArrowRight className="size-3" aria-hidden />
          </Link>{" "}
          to refresh your twin&rsquo;s memory. (The editor can also re-index for you on save.)
        </p>
      </section>
    </div>
  );
}
