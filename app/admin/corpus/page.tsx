import { CheckCircle2, AlertCircle, FileText, KeyRound } from "lucide-react";
import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CorpusFiles } from "@/components/admin/corpus-files";
import { AdminKeys } from "@/components/admin/admin-keys";
import { RetrievalModelField } from "@/components/admin/retrieval-model-field";
import { BackendField } from "@/components/admin/backend-field";
import { vectorsStatus } from "@/lib/rag/vectors-file";
import { canWriteCorpus, listCorpus } from "@/lib/rag/corpus-store";

export const runtime = "nodejs";

export default async function CorpusPage() {
  const files = await listCorpus();
  const hasGemini = Boolean(resolveGeminiApiKey());
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const storeName = config.rag.storeName.trim();
  const storeSet = storeName.length > 0;
  const backend = config.rag.backend;
  const local =
    backend === "local"
      ? await vectorsStatus()
      : { chunks: 0, bytes: 0, builtAt: null, where: "none" as const };
  const provisioned = backend === "local" ? local.chunks > 0 : storeSet;
  const canWrite = canWriteCorpus();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Corpus</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your twin answers from these files. Choose how it retrieves them, then index below.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Retrieval</CardTitle>
          <CardDescription>How your twin recalls your corpus at chat time.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <BackendField />

          {backend === "local" ? (
            <div className="border-border space-y-2 border-t pt-4">
              <StatusRow
                ok={local.chunks > 0}
                okLabel="Indexed"
                badLabel="Not indexed"
                icon={<FileText className="h-4 w-4" />}
                title="Local vector index"
                detail={
                  local.chunks > 0
                    ? `${local.chunks} chunks · ${(local.bytes / 1024).toFixed(0)} KB · ${
                        local.where === "blob" ? "Vercel Blob" : `${config.rag.contentDir}/.vectors.json`
                      }${local.builtAt ? ` · built ${local.builtAt.slice(0, 10)}` : ""}`
                    : "Add files below and press Re-index to build the vectors file."
                }
              />
              <p className="text-muted-foreground text-xs">
                Sub-1s retrieval, no database.{" "}
                {local.where === "blob"
                  ? "Re-index updates Vercel Blob live — no redeploy needed."
                  : "Re-index rebuilds the vectors; commit content/.vectors.json so it ships with your deploy (or add Vercel Blob to update without redeploying)."}
              </p>
            </div>
          ) : backend === "filesearch" ? (
            <div className="border-border space-y-3 border-t pt-4">
              <StatusRow
                ok={storeSet}
                okLabel="Set"
                badLabel="Not provisioned"
                icon={<FileText className="h-4 w-4" />}
                title="File Search store"
                detail={
                  storeSet
                    ? storeName
                    : "Press Re-index below (or run provision-store) to create + populate the store."
                }
              />
              <RetrievalModelField />
            </div>
          ) : (
            <p className="border-border text-muted-foreground border-t pt-4 text-xs">
              Retrieval is off — the twin answers from its persona only.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-muted-foreground" />
            API keys
          </CardTitle>
          <CardDescription>
            Your twin talks via OpenRouter and remembers via Gemini File Search. Saved to .env.local
            in dev (host env vars in production). Use Disconnect to revoke a key.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AdminKeys hasOpenRouter={hasOpenRouter} hasGemini={hasGemini} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Files in <code className="font-mono text-base">{config.rag.contentDir}/</code>
          </CardTitle>
          <CardDescription>
            {files.length} file{files.length === 1 ? "" : "s"} (.md, .mdx, .txt, .pdf). Upload, remove,
            and index them here — they&rsquo;re what your twin draws on.
            {canWrite ? null : " (Editing is local-dev only; in production, change content/ in the repo and redeploy.)"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CorpusFiles
            files={files}
            canWrite={canWrite}
            hasGemini={hasGemini}
            provisioned={provisioned}
          />
        </CardContent>
      </Card>

      <p className="px-1 text-xs text-muted-foreground">
        Prefer the terminal? <code className="font-mono">npm run embed</code> (local vectors), or{" "}
        <code className="font-mono">npm run provision-store</code> then{" "}
        <code className="font-mono">npm run ingest</code> (File Search), from your project root.
      </p>
    </div>
  );
}

function StatusRow({
  ok,
  okLabel,
  badLabel,
  icon,
  title,
  detail,
}: {
  ok: boolean;
  okLabel: string;
  badLabel: string;
  icon: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-border px-4 py-3">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{title}</span>
          {ok ? (
            <Badge variant="secondary" className="gap-1">
              <CheckCircle2 className="h-3 w-3 text-green-600" />
              {okLabel}
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1">
              <AlertCircle className="h-3 w-3" />
              {badLabel}
            </Badge>
          )}
        </div>
        <p className="mt-0.5 break-words text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

