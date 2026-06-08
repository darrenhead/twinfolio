import { notFound } from "next/navigation";

import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { isTextExt } from "@/lib/rag/corpus-formats";
import { canWriteCorpus, corpusFileExists, readCorpusFile } from "@/lib/rag/corpus-store";
import { safeExistingName, DELETABLE_EXT } from "@/lib/rag/corpus-name";
import { CorpusDocEditor } from "@/components/admin/corpus-doc-editor";

export const runtime = "nodejs";

/**
 * Full-page corpus document view (under Knowledge → Documents): edit a text doc,
 * view a PDF, or create a new note (when the route segment is "new").
 */
export default async function KnowledgeDocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const decoded = safeDecode(id);
  const hasGemini = Boolean(resolveGeminiApiKey());
  const canWrite = canWriteCorpus();
  const backend = config.rag.backend;

  if (decoded === "new") {
    return (
      <CorpusDocEditor creating name="" initialText="" mode="text" canWrite={canWrite} hasGemini={hasGemini} backend={backend} />
    );
  }

  const safe = safeExistingName(decoded, DELETABLE_EXT);
  if (!safe) notFound();

  // Rich formats (PDF, Office docs, images) aren't UTF-8 — show the binary notice
  // instead of the text editor.
  if (!isTextExt(safe)) {
    if (!(await corpusFileExists(safe))) notFound();
    return (
      <CorpusDocEditor creating={false} name={safe} initialText="" mode="binary" canWrite={canWrite} hasGemini={hasGemini} backend={backend} />
    );
  }

  const text = await readCorpusFile(safe);
  if (text == null) notFound();

  return (
    <CorpusDocEditor
      creating={false}
      name={safe}
      initialText={text}
      mode="text"
      canWrite={canWrite}
      hasGemini={hasGemini}
      backend={backend}
    />
  );
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
