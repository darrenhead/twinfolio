import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";
import { uploadAccept } from "@/lib/rag/corpus-formats";
import { canWriteCorpus, listCorpus } from "@/lib/rag/corpus-store";
import { KnowledgeChrome } from "@/components/admin/knowledge-chrome";

export const runtime = "nodejs";

/**
 * Knowledge shell. Server component so it can resolve write-permission +
 * rich-upload support (which the header Add menu needs) and whether there's
 * anything to map (gates the "Explore" button); the interactive chrome lives in
 * the client KnowledgeChrome.
 */
export default async function KnowledgeLayout({ children }: { children: React.ReactNode }) {
  const canWrite = canWriteCorpus();
  // The picker offers every format we can store (dev FS); whether a file actually
  // grounds is surfaced afterward (badges + toast), not by restricting the picker.
  const upload = uploadAccept(canWriteEnv());
  const hasData = config.projects.length > 0 || (await listCorpus()).length > 0;

  return (
    <KnowledgeChrome canWrite={canWrite} upload={upload} hasData={hasData}>
      {children}
    </KnowledgeChrome>
  );
}
