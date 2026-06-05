import { extname } from "node:path";
import { notFound } from "next/navigation";

import { resolveGeminiApiKey } from "@/lib/rag/types";
import { canWriteCorpus, corpusFileExists, readCorpusFile } from "@/lib/rag/corpus-store";
import { safeExistingName, DELETABLE_EXT } from "@/lib/rag/corpus-name";
import { CorpusDocEditor } from "@/components/admin/corpus-doc-editor";

export const runtime = "nodejs";

/**
 * Full-page corpus document view: edit a text doc, view a PDF, or create a new
 * note (when the route segment is "new"). Replaces the old right-side sheet.
 */
export default async function CorpusDocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const decoded = safeDecode(id);
  const hasGemini = Boolean(resolveGeminiApiKey());
  const canWrite = canWriteCorpus();

  if (decoded === "new") {
    return (
      <CorpusDocEditor creating name="" initialText="" mode="text" canWrite={canWrite} hasGemini={hasGemini} />
    );
  }

  const safe = safeExistingName(decoded, DELETABLE_EXT);
  if (!safe) notFound();

  const isPdf = extname(safe).toLowerCase() === ".pdf";
  if (isPdf) {
    if (!(await corpusFileExists(safe))) notFound();
    return (
      <CorpusDocEditor creating={false} name={safe} initialText="" mode="binary" canWrite={canWrite} hasGemini={hasGemini} />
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
