import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Sparkles, X } from "lucide-react";

import { config } from "@/lib/config";
import { listCorpus, readCorpusDocs, readCorpusPdfs } from "@/lib/rag/corpus-store";
import { extractPdfText } from "@/lib/rag/pdf-extract";
import { buildCorpusGraph } from "@/lib/corpus/graph";
import { topicsForDocs } from "@/lib/corpus/extract-topics";
import { CorpusGraph } from "@/components/admin/corpus-graph";

export const runtime = "nodejs";

/**
 * Full-screen "twin map" — the corpus graph gets the whole main area (like the
 * Theme Studio), reached from a launcher on the Documents tab. Rendered chrome-
 * free by knowledge/layout.tsx and full-bleed by admin-shell.
 */
export default async function KnowledgeMapPage() {
  const t = await getTranslations("adminKnowledge");
  const [files, textDocs, pdfs] = await Promise.all([
    listCorpus(),
    readCorpusDocs(),
    readCorpusPdfs(),
  ]);
  const textByName = new Map(textDocs.map((d) => [d.name, d.text]));
  // PDFs are corpus content too — extract their text (unpdf) so they're real
  // nodes (with a summary, and any headings become topics) instead of invisible
  // binaries. Without this a résumé-only twin shows an empty map.
  for (const pdf of pdfs) {
    if (textByName.has(pdf.name)) continue;
    const text = await extractPdfText(pdf.bytes);
    if (text) textByName.set(pdf.name, text);
  }

  // Enrich with LLM-extracted entities (cached) so heading-less docs — a résumé,
  // a plain PDF — still web through their skills/employers/languages. Degrade-
  // safe: no OpenRouter key → empty map of topics → heading-only graph.
  const topicsByName = await topicsForDocs(
    [...textByName].map(([name, text]) => ({ name, text })),
  );

  const graph = buildCorpusGraph({
    ownerName: config.persona.name,
    ownerAvatar: config.persona.avatar,
    docs: files.map((f) => ({
      name: f.name,
      ext: f.ext,
      text: textByName.get(f.name) ?? null,
      topics: topicsByName.get(f.name) ?? [],
    })),
    projects: config.projects.map((p) => ({
      slug: p.slug,
      name: p.name,
      tags: p.tags ?? [],
      status: p.status,
      description: p.description,
    })),
  });
  // Render once there's the owner plus at least one real content node (a doc or
  // project), so an early corpus (e.g. one uploaded résumé) shows rather than
  // looking empty after content was added.
  const showGraph = graph.nodes.length > 1;

  return (
    // No header — the graph fills the entire content area for pure interaction.
    // A single floating Close (top-left) is the only chrome; the graph's own
    // zoom/reset controls sit top-right. The sidebar rail stays (admin-shell).
    <div className="relative min-h-0 flex-1">
      <Link
        href="/admin/knowledge"
        aria-label={t("map.closeMap")}
        className="bg-background/80 text-muted-foreground hover:bg-accent hover:text-foreground absolute start-4 top-4 z-30 inline-flex h-9 items-center gap-1.5 rounded-md border border-border px-2.5 text-sm shadow-sm backdrop-blur transition-colors"
      >
        <X className="size-4" aria-hidden />
        {t("map.close")}
      </Link>

      {showGraph ? (
        <CorpusGraph graph={graph} className="h-full md:h-full rounded-none border-0" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center px-6 text-center">
          <Sparkles className="text-muted-foreground/50 size-8" aria-hidden />
          <p className="text-foreground mt-3 text-sm font-medium">
            {t("map.emptyTitle")}
          </p>
          <p className="text-muted-foreground mt-1 max-w-sm text-sm">
            {t("map.emptyBody")}
          </p>
        </div>
      )}
    </div>
  );
}
