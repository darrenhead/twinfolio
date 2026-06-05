import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { config } from "@/lib/config";
import { canWriteEnv } from "@/lib/keys/env-file";
import { listCorpus, canWriteCorpus } from "@/lib/rag/corpus-store";
import { CorpusTable } from "@/components/admin/corpus-table";

export const runtime = "nodejs";

/**
 * Knowledge → Documents tab — just the data table (the working surface). The
 * title, tab bar, "Add", and "Explore the map" launcher all live in the header
 * (KnowledgeChrome), so they stay put as the list grows.
 */
export default async function KnowledgeDocumentsPage() {
  const files = await listCorpus();
  const canWrite = canWriteCorpus();
  const backend = config.rag.backend;
  // PDFs only ground answers under File Search, and only upload to the dev
  // filesystem (the Blob path skips them). Advertise PDF uploads only where
  // they actually work, so we never promise indexing that won't happen.
  const allowPdf = backend === "filesearch" && canWriteEnv();

  return (
    <section className="space-y-3">
      <CorpusTable files={files} canWrite={canWrite} backend={backend} allowPdf={allowPdf} showAdd={false} />
      <p className="text-muted-foreground/80 px-1 text-xs">
        Changed your data?{" "}
        <Link
          href="/admin/settings/keys"
          className="text-foreground inline-flex items-center gap-1 underline-offset-2 hover:underline"
        >
          Re-index in Settings
          <ArrowRight className="size-3" aria-hidden />
        </Link>{" "}
        to refresh your twin&rsquo;s memory. (The editor can also re-index for you on save.)
      </p>
    </section>
  );
}
