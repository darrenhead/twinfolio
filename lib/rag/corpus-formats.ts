// ─────────────────────────────────────────────────────────────────────────────
// corpus-formats.ts — the single source of truth for which file types the corpus
// accepts, how they're classified, and their MIME types. PURE + isomorphic: no
// node:* or browser-only imports, so it's safe to pull into client components
// (the Add menus read the `accept` strings) AND server routes/scripts alike.
//
// Three tiers, by how the twin can use them:
//   TEXT  — editable in the doc editor; the LOCAL backend can embed them.
//   DOC   — File Search extracts text from them (PDF, Office, HTML, CSV, JSON).
//   IMAGE — File Search retrieves them multimodally (needs a multimodal store —
//           see MULTIMODAL_EMBEDDING_MODEL).
// DOC + IMAGE are "rich": File-Search-only, binary in the UI (no text editing),
// and never written to the text-only Blob corpus.
// ─────────────────────────────────────────────────────────────────────────────

/** Plain-text docs: editable in the editor, embeddable by the local backend. */
export const TEXT_EXTS = [".md", ".mdx", ".txt"] as const;

/** Document/data formats File Search extracts text from (not the local backend). */
export const DOC_EXTS = [
  ".pdf",
  ".docx",
  ".pptx",
  ".xlsx",
  ".html",
  ".htm",
  ".csv",
  ".json",
] as const;

/** Image formats File Search retrieves multimodally (≤4K×4K; PNG/JPEG only). */
export const IMAGE_EXTS = [".png", ".jpg", ".jpeg"] as const;

/** Non-text formats — File-Search-only, binary in the UI (DOC + IMAGE). */
export const RICH_EXTS = [...DOC_EXTS, ...IMAGE_EXTS] as const;

/** Everything the corpus accepts on upload. */
export const CORPUS_EXTS = [...TEXT_EXTS, ...RICH_EXTS] as const;

/**
 * The embedding model a File Search store must be CREATED with to retrieve
 * images. It handles text too, so it's safe as the default for every new store.
 * A store made without it stays text-only — images won't ground until the corpus
 * is re-provisioned into a fresh multimodal store. Format: `models/{model}`.
 */
export const MULTIMODAL_EMBEDDING_MODEL = "models/gemini-embedding-2";

/** `accept` attribute for a text-only file input (notes, project files). */
export const ACCEPT_TEXT = TEXT_EXTS.join(",");
/** `accept` attribute when rich uploads (docs + images) are supported. */
export const ACCEPT_RICH = CORPUS_EXTS.join(",");
/** What the Add menu's file picker accepts + the short hint shown beside it. */
export type UploadAccept = { accept: string; hint: string };

/**
 * What the upload picker accepts + its hint. Binary formats (images, PDFs, Office
 * docs) can only be written to the dev filesystem — the prod Blob corpus is
 * text-only — so `canWriteFs` is the ONLY gate. The picker offers every supported
 * format in dev regardless of the retrieval backend, so a user can always add
 * e.g. `resume.pdf`; whether a given file actually GROUNDS answers is surfaced
 * afterward (see `isIndexable` + the corpus-table badges + the upload toast).
 */
export function uploadAccept(canWriteFs: boolean): UploadAccept {
  return canWriteFs
    ? { accept: ACCEPT_RICH, hint: "docs · PDF · images" }
    : { accept: ACCEPT_TEXT, hint: ".md .txt" };
}

/**
 * Whether a file will actually ground answers on the given backend — the truth
 * the upload toast + row badges report:
 *   • File Search → every supported format (extracted/embedded natively)
 *   • Local       → text, PDFs (text-extracted via unpdf), and images (grounded
 *                   via an AI caption). Office docs (Word/PowerPoint/Excel) and
 *                   HTML/CSV/JSON are NOT extracted locally — they need File Search.
 *   • None        → nothing (retrieval is off)
 */
export function isIndexable(name: string, backend: "local" | "filesearch" | "none"): boolean {
  if (backend === "filesearch") return isCorpusExt(name);
  if (backend === "local") return isTextExt(name) || isImageExt(name) || isPdfExt(name);
  return false;
}

/** Lowercased extension incl. the dot, e.g. ".md" / ".png" / "" if none. */
export function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
}

/** A text doc the editor can open + the local backend can embed. */
export function isTextExt(name: string): boolean {
  return (TEXT_EXTS as readonly string[]).includes(extOf(name));
}

/** An image (File Search multimodal). */
export function isImageExt(name: string): boolean {
  return (IMAGE_EXTS as readonly string[]).includes(extOf(name));
}

/** A PDF — text-extracted via unpdf on the local backend; native on File Search. */
export function isPdfExt(name: string): boolean {
  return extOf(name) === ".pdf";
}

/** A non-text, File-Search-only format (PDF, Office doc, image, …). */
export function isRichExt(name: string): boolean {
  return (RICH_EXTS as readonly string[]).includes(extOf(name));
}

/** Whether the corpus accepts a file with this name/extension at all. */
export function isCorpusExt(name: string): boolean {
  return (CORPUS_EXTS as readonly string[]).includes(extOf(name));
}

/**
 * MIME type for a corpus file, by extension. REQUIRED on every
 * `uploadToFileSearchStore` call: the SDK can't infer the type for `.md`/`.mdx`
 * and THROWS ("Can not determine mimeType") otherwise — silently leaving the
 * store empty. Always pass this in the upload config. Supersedes the legacy
 * (text-only) helper in lib/rag/types.ts.
 */
export function mimeTypeForPath(path: string): string {
  switch (extOf(path)) {
    case ".md":
    case ".mdx":
    case ".markdown":
      return "text/markdown";
    case ".pdf":
      return "application/pdf";
    case ".html":
    case ".htm":
      return "text/html";
    case ".csv":
      return "text/csv";
    case ".json":
      return "application/json";
    case ".docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case ".pptx":
      return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    case ".xlsx":
      return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".txt":
    default:
      return "text/plain";
  }
}
