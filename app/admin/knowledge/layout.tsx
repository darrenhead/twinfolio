import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";
import { canWriteCorpus } from "@/lib/rag/corpus-store";
import { KnowledgeChrome } from "@/components/admin/knowledge-chrome";

export const runtime = "nodejs";

/**
 * Knowledge shell. Server component so it can resolve write-permission +
 * PDF-support (which the elevated Add menu needs); the interactive chrome
 * (active tab, the Add menu) lives in the client KnowledgeChrome.
 */
export default function KnowledgeLayout({ children }: { children: React.ReactNode }) {
  const canWrite = canWriteCorpus();
  const allowPdf = config.rag.backend === "filesearch" && canWriteEnv();

  return (
    <KnowledgeChrome canWrite={canWrite} allowPdf={allowPdf}>
      {children}
    </KnowledgeChrome>
  );
}
