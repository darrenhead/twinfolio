// ─────────────────────────────────────────────────────────────────────────────
// pdf-extract.ts — extract a PDF's text for the LOCAL backend (SERVER-ONLY).
//
// File Search extracts PDF text on Gemini's side; the local (OpenRouter) backend
// has no such service, so we pull the text out here with `unpdf` (a serverless-
// friendly PDF.js build) and embed it as plain text — same path as a .md/.txt
// doc. This is what lets a dropped résumé PDF ground answers with NO Gemini key.
//
// Degrade-safe: any parse failure (encrypted, image-only/scanned, corrupt) logs
// and returns "" so the index build skips that file rather than aborting.
// ─────────────────────────────────────────────────────────────────────────────
import { extractText, getDocumentProxy } from "unpdf";

/**
 * Extract all text from a PDF's bytes as one string. Returns "" on any failure
 * or when the PDF carries no extractable text (e.g. a scanned/image-only PDF,
 * which has no text layer — that needs OCR we don't do here).
 */
export async function extractPdfText(bytes: Buffer): Promise<string> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await extractText(pdf, { mergePages: true });
    const joined = Array.isArray(text) ? text.join("\n\n") : (text ?? "");
    return joined.trim();
  } catch (err) {
    console.warn(
      "[rag/pdf-extract] extract failed (skipping):",
      err instanceof Error ? err.message : String(err),
    );
    return "";
  }
}
