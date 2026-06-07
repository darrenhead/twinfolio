import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";
import { uploadAccept } from "@/lib/rag/corpus-formats";
import { listCorpus, canWriteCorpus } from "@/lib/rag/corpus-store";
import { CorpusTable } from "@/components/admin/corpus-table";
import { ShowSourcesField } from "@/components/admin/show-sources-field";

export const runtime = "nodejs";

/**
 * Knowledge → Documents tab — just the data table (the working surface). The
 * title, tab bar, "Add", and "Explore the map" launcher all live in the header
 * (KnowledgeChrome), so they stay put as the list grows.
 */
export default async function KnowledgeDocumentsPage() {
  const t = await getTranslations("adminKnowledge");
  const files = await listCorpus();
  const canWrite = canWriteCorpus();
  const backend = config.rag.backend;
  // The picker offers every format we can store; index status (badges + toast)
  // tells the user honestly what actually grounds. See uploadAccept.
  const upload = uploadAccept(canWriteEnv());

  return (
    <section className="space-y-3">
      <CorpusTable files={files} canWrite={canWrite} backend={backend} upload={upload} showAdd={false} />
      <p className="text-muted-foreground/80 px-1 text-xs">
        {t("documentsFootnote.lead")}{" "}
        <Link
          href="/admin/settings/keys"
          className="text-foreground inline-flex items-center gap-1 underline-offset-2 hover:underline"
        >
          {t("documentsFootnote.link")}
          <ArrowRight className="size-3" aria-hidden />
        </Link>{" "}
        {t("documentsFootnote.tail")}
      </p>

      {/* Whether grounded answers reveal their numbered source receipts to
          visitors — a knowledge-display setting, so it lives here, not buried
          under Settings → Keys. */}
      <div className="bg-card border-border/60 mt-2 rounded-2xl border p-5 sm:p-6">
        <ShowSourcesField />
      </div>
    </section>
  );
}
