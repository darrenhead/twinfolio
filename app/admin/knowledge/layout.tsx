import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";
import { canWriteCorpus, listCorpus } from "@/lib/rag/corpus-store";
import { KnowledgeChrome } from "@/components/admin/knowledge-chrome";

export const runtime = "nodejs";

/**
 * Knowledge shell. Server component so it can resolve write-permission +
 * PDF-support (which the header Add menu needs) and whether there's anything to
 * map (gates the "Explore" button); the interactive chrome lives in the client
 * KnowledgeChrome.
 */
export default async function KnowledgeLayout({ children }: { children: React.ReactNode }) {
  const canWrite = canWriteCorpus();
  const allowPdf = config.rag.backend === "filesearch" && canWriteEnv();
  const hasData = config.projects.length > 0 || (await listCorpus()).length > 0;

  return (
    <KnowledgeChrome canWrite={canWrite} allowPdf={allowPdf} hasData={hasData}>
      {children}
    </KnowledgeChrome>
  );
}
