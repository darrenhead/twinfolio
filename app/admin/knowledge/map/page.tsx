import Link from "next/link";
import { Sparkles, X } from "lucide-react";

import { config } from "@/lib/config";
import { listCorpus, readCorpusDocs } from "@/lib/rag/corpus-store";
import { buildCorpusGraph } from "@/lib/corpus/graph";
import { CorpusGraph } from "@/components/admin/corpus-graph";

export const runtime = "nodejs";

/**
 * Full-screen "twin map" — the corpus graph gets the whole main area (like the
 * Theme Studio), reached from a launcher on the Documents tab. Rendered chrome-
 * free by knowledge/layout.tsx and full-bleed by admin-shell.
 */
export default async function KnowledgeMapPage() {
  const [files, textDocs] = await Promise.all([listCorpus(), readCorpusDocs()]);
  const textByName = new Map(textDocs.map((d) => [d.name, d.text]));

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
  const showGraph = graph.nodes.length > 2;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="border-border flex items-center justify-between gap-3 border-b px-4 py-3 md:px-6">
        <div className="flex items-center gap-2">
          <Sparkles className="text-primary size-4" aria-hidden />
          <h1 className="text-sm font-semibold">Your twin, mapped</h1>
          <span className="text-muted-foreground hidden text-xs sm:inline">
            Drag to explore; click a node to open it.
          </span>
        </div>
        <Link
          href="/admin/knowledge"
          className="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm transition-colors"
        >
          <X className="size-4" aria-hidden />
          Close
        </Link>
      </header>

      <div className="min-h-0 flex-1 p-4 md:p-6">
        {showGraph ? (
          <CorpusGraph graph={graph} className="h-full rounded-xl md:h-full" />
        ) : (
          <div className="bg-muted/20 flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 text-center">
            <Sparkles className="text-muted-foreground/50 size-8" aria-hidden />
            <p className="text-foreground mt-3 text-sm font-medium">
              Your map grows as you add memories
            </p>
            <p className="text-muted-foreground mt-1 max-w-sm text-sm">
              Add a document or interview your twin, and the connections we learn about you will be
              drawn here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
