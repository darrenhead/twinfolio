import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { CheckCircle2, AlertCircle, FileText, KeyRound } from "lucide-react";
import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { canWriteEnv } from "@/lib/keys/env-file";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CorpusFiles } from "@/components/admin/corpus-files";
import { AdminKeys } from "@/components/admin/admin-keys";

export const runtime = "nodejs";

type CorpusFile = { name: string; sizeKb: number };

function listCorpus(dir: string): CorpusFile[] {
  try {
    const base = join(process.cwd(), dir);
    return readdirSync(base, { withFileTypes: true })
      .filter((e) => e.isFile() && /\.(md|mdx|txt|pdf)$/i.test(e.name))
      .map((e) => {
        let sizeKb = 0;
        try {
          sizeKb = Math.max(1, Math.round(statSync(join(base, e.name)).size / 1024));
        } catch {
          /* ignore */
        }
        return { name: e.name, sizeKb };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export default function CorpusPage() {
  const files = listCorpus(config.rag.contentDir);
  const hasGemini = Boolean(resolveGeminiApiKey());
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY);
  const storeName = config.rag.storeName.trim();
  const storeSet = storeName.length > 0;
  const ragEnabled = config.rag.backend === "filesearch";
  const canWrite = canWriteEnv();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Corpus</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your twin answers from these files via Gemini File Search — managed retrieval, no vector
          database.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>File Search store</CardTitle>
          <CardDescription>Status of your managed retrieval backend.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <StatusRow
            ok={ragEnabled}
            okLabel="Enabled"
            badLabel="Disabled"
            icon={<FileText className="h-4 w-4" />}
            title="RAG backend"
            detail={`backend = "${config.rag.backend}" · retrieval model ${config.rag.retrievalModel} · topK ${config.rag.topK}`}
          />
          <StatusRow
            ok={storeSet}
            okLabel="Set"
            badLabel="Not provisioned"
            icon={<FileText className="h-4 w-4" />}
            title="Store name"
            detail={
              storeSet
                ? storeName
                : "Run provision-store, then set GEMINI_FILE_SEARCH_STORE_NAME to the printed value."
            }
          />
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
            provisioned={storeSet}
          />
        </CardContent>
      </Card>

      <p className="px-1 text-xs text-muted-foreground">
        Prefer the terminal? <code className="font-mono">npm run provision-store</code> then{" "}
        <code className="font-mono">npm run ingest</code> do the same from your project root.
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

