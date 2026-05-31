import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { CheckCircle2, AlertCircle, FileText, KeyRound } from "lucide-react";
import { config } from "@/lib/config";
import { resolveGeminiApiKey } from "@/lib/rag/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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
  const storeName = config.rag.storeName.trim();
  const storeSet = storeName.length > 0;
  const ragEnabled = config.rag.backend === "filesearch";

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
            ok={hasGemini}
            okLabel="Set"
            badLabel="Missing"
            icon={<KeyRound className="h-4 w-4" />}
            title="Gemini API key"
            detail={
              hasGemini
                ? "A Gemini key is present in the environment."
                : "Set GEMINI_API_KEY (or GOOGLE_API_KEY) to enable retrieval."
            }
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
          <CardTitle>
            Files in <code className="font-mono text-base">{config.rag.contentDir}/</code>
          </CardTitle>
          <CardDescription>
            {files.length} file{files.length === 1 ? "" : "s"} eligible for indexing (.md, .mdx, .txt,
            .pdf).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {files.length === 0 ? (
            <div className="flex items-start gap-3 rounded-md border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                No corpus files found. Drop markdown, text, or PDF into{" "}
                <code className="font-mono">{config.rag.contentDir}/</code> to give your twin
                something to ground on.
              </span>
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {files.map((f) => (
                <li key={f.name} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="font-mono">{f.name}</span>
                  </span>
                  <span className="tabular-nums text-muted-foreground">{f.sizeKb} KB</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sync your corpus</CardTitle>
          <CardDescription>Run these from your project root. Uploads are a future UI.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Command
            title="1 · Provision the store (once)"
            note="Creates a File Search store and indexes everything in content/. Prints the store name to put in your env."
          >
            npm run provision-store
          </Command>
          <Command
            title="2 · Add or re-sync files (idempotent)"
            note="Re-runs after you edit content/. Skips unchanged files by hash."
          >
            npm run ingest
          </Command>
        </CardContent>
      </Card>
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

function Command({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-sm font-medium">{title}</div>
      <pre className="overflow-x-auto rounded-md border border-border bg-muted px-4 py-2.5 font-mono text-sm">
        <code>{children}</code>
      </pre>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
