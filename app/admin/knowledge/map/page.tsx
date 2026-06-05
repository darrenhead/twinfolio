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
    ownerAvatar: config.persona.avatar,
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
    // No header — the graph fills the entire content area for pure interaction.
    // A single floating Close (top-left) is the only chrome; the graph's own
    // zoom/reset controls sit top-right. The sidebar rail stays (admin-shell).
    <div className="relative min-h-0 flex-1">
      <Link
        href="/admin/knowledge"
        aria-label="Close map"
        className="bg-background/80 text-muted-foreground hover:bg-accent hover:text-foreground absolute left-4 top-4 z-30 inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-2.5 text-sm shadow-sm backdrop-blur transition-colors"
      >
        <X className="size-4" aria-hidden />
        Close
      </Link>

      {showGraph ? (
        <CorpusGraph graph={graph} className="h-full md:h-full rounded-none border-0" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center px-6 text-center">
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
  );
}
