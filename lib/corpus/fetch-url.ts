// ─────────────────────────────────────────────────────────────────────────────
// fetch-url.ts — fetch a web page, reduce it to a clean text note, and save it
// into the corpus (SERVER-ONLY). Shared by the admin "import from URL" route AND
// the interview `read_url` tool (voice + text), so the SSRF guard + extractor +
// save logic live in exactly one place.
//
// SSRF: host-format screening (rejects loopback names, IPv4-mapped IPv6, and
// bare-integer/hex/octal IP literals) PLUS a DNS-resolution check (every resolved
// address must be public). Redirects are followed manually so each hop is
// re-validated before we connect. The importer is admin-gated at the route layer.
// ─────────────────────────────────────────────────────────────────────────────
import { lookup } from "node:dns/promises";

import { canWriteEnv } from "@/lib/keys/env-file";
import { blobEnabled } from "@/lib/rag/vectors-file";
import { corpusFileExists, writeCorpusFile } from "@/lib/rag/corpus-store";
import { excerpt } from "@/lib/corpus/graph";

const FETCH_TIMEOUT_MS = 12_000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_TEXT_CHARS = 200_000;

export type ImportUrlResult =
  | { ok: true; name: string; title: string; excerpt: string }
  | { ok: false; status: number; error: string; message: string };

/** Private/loopback/link-local/reserved IPv4 ranges (the SSRF blocklist). */
function ipv4Blocked(a: number, b: number): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) || // link-local, incl. cloud metadata 169.254.169.254
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT 100.64.0.0/10
    a >= 224 // multicast / reserved / broadcast
  );
}

/** Block an IPv6 literal/address by its loopback / private / mapped prefixes. */
function ipv6Blocked(addr: string): boolean {
  const s = addr.toLowerCase().replace(/^\[|\]$/g, "");
  if (s === "::1" || s === "::" || s === "::0") return true;
  if (s.startsWith("::ffff:") || s.startsWith("::") || s.startsWith("64:ff9b")) return true; // mapped / translated / unspecified
  if (s.startsWith("fc") || s.startsWith("fd")) return true; // ULA fc00::/7
  if (/^fe[89ab]/.test(s)) return true; // link-local fe80::/10
  return false;
}

/**
 * Synchronous hostname screen. Rejects loopback names, ambiguous numeric host
 * formats (bare-integer / hex / octal IPv4), IPv4-mapped IPv6, and private IP
 * literals. DNS names that pass still get a resolution check (assertHostSafe).
 */
export function hostBlockedSync(hostnameRaw: string): boolean {
  const h = hostnameRaw.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (h.includes(":")) return ipv6Blocked(h);
  if (/^\d+$/.test(h)) return true; // bare-integer IP, e.g. 2130706433 → 127.0.0.1
  if (h.includes("0x")) return true; // hex octet(s)
  const dotted = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (dotted) {
    const octets = [dotted[1], dotted[2], dotted[3], dotted[4]];
    if (octets.some((o) => o.length > 1 && o.startsWith("0"))) return true; // octal form
    const [a, b, c, d] = octets.map(Number);
    if (a > 255 || b > 255 || c > 255 || d > 255) return true;
    return ipv4Blocked(a, b);
  }
  return false;
}

/** Resolve a DNS hostname and reject if ANY resolved address is private. */
export async function assertHostSafe(hostname: string): Promise<boolean> {
  const h = hostname.replace(/^\[|\]$/g, "");
  if (h.includes(":") || /^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return true; // IP literal — already screened
  try {
    const addrs = await lookup(h, { all: true });
    if (addrs.length === 0) return false;
    for (const { address, family } of addrs) {
      if (family === 4) {
        const [a, b] = address.split(".").map(Number);
        if (ipv4Blocked(a, b)) return false;
      } else if (ipv6Blocked(address)) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Parse + screen a user-supplied URL. Scheme-less input (e.g. "taberu.ai" or
 * "www.taberu.ai/x") is coerced to https:// so people can type a bare domain;
 * inputs that already carry a scheme are left untouched, so "http://x" stays
 * http and "ftp://x" is still rejected by the http(s)-only check below. The
 * SSRF host guard runs AFTER coercion and is not weakened.
 */
export function validUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  // No scheme present → assume https. "Scheme present" means it carries a "://"
  // authority (any "ftp://x", "http://x") or is already explicitly http(s):. So
  // "taberu.ai" / "www.taberu.ai/x" coerce to https://…, while "http://x" stays
  // http and "ftp://x" is left for the protocol check below to reject.
  const hasScheme =
    trimmed.includes("://") || /^https?:/i.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let u: URL;
  try {
    u = new URL(candidate);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (hostBlockedSync(u.hostname)) return null;
  return u;
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&[a-z]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? m);
}

/** Reduce an HTML document to a readable text note (title + body text). */
export function htmlToText(html: string): { title: string; body: string } {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const title = decodeEntities((titleMatch?.[1] ?? h1Match?.[1] ?? "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

  let body = html
    .replace(/<(script|style|noscript|svg|head|nav|footer|header|aside|form|template)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|section|article|li|tr|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, " ");

  body = decodeEntities(body)
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, body };
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/https?:\/\//, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

async function uniqueName(base: string): Promise<string> {
  const stem = slugify(base) || "page";
  if (!(await corpusFileExists(`${stem}.md`))) return `${stem}.md`;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${stem}-${i}.md`;
    if (!(await corpusFileExists(candidate))) return candidate;
  }
  return `${stem}-${Date.now()}.md`;
}

/**
 * Fetch a URL, reduce it to a clean text note, and save it into the corpus.
 * Returns the saved filename, the page title, and a short excerpt (for a chat /
 * interview confirmation). Never throws — failures come back as `ok: false`.
 */
export async function importUrlToCorpus(rawUrl: string): Promise<ImportUrlResult> {
  if (!canWriteEnv() && !blobEnabled()) {
    return {
      ok: false,
      status: 400,
      error: "read_only",
      message:
        "Saving needs a writable corpus. Add Vercel Blob (set BLOB_READ_WRITE_TOKEN), or add files to content/ in the repo and redeploy.",
    };
  }

  const target = validUrl(rawUrl);
  if (!target) {
    return { ok: false, status: 400, error: "invalid_url", message: "Enter a valid public http(s) URL." };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  let res: Response;
  try {
    // Manual redirects so every hop is re-validated (format + resolved IP).
    let current = target;
    for (let hop = 0; ; hop++) {
      if (!(await assertHostSafe(current.hostname))) {
        clearTimeout(timer);
        return { ok: false, status: 400, error: "blocked", message: "That address resolves to a private network and was blocked." };
      }
      res = await fetch(current.href, {
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "User-Agent": "TwinfolioBot/1.0 (+corpus import)",
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        },
      });
      if (res.status < 300 || res.status >= 400) break;
      const loc = res.headers.get("location");
      if (!loc) break;
      if (hop >= 5) {
        clearTimeout(timer);
        return { ok: false, status: 502, error: "too_many_redirects", message: "That URL redirected too many times." };
      }
      let next: URL;
      try {
        next = new URL(loc, current);
      } catch {
        clearTimeout(timer);
        return { ok: false, status: 400, error: "blocked", message: "That URL redirected somewhere we couldn't parse." };
      }
      if ((next.protocol !== "http:" && next.protocol !== "https:") || hostBlockedSync(next.hostname)) {
        clearTimeout(timer);
        return { ok: false, status: 400, error: "blocked", message: "That URL redirected to a blocked address." };
      }
      current = next;
    }
  } catch (err) {
    clearTimeout(timer);
    const aborted = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      status: 502,
      error: "fetch_failed",
      message: aborted ? "That page took too long to load." : "Couldn't reach that URL.",
    };
  }
  clearTimeout(timer);

  if (!res.ok) {
    return { ok: false, status: 502, error: "bad_status", message: `That page returned ${res.status}.` };
  }

  const ctype = (res.headers.get("content-type") ?? "").toLowerCase();
  if (ctype !== "" && !/text\/html|text\/plain|text\/markdown|application\/xhtml/.test(ctype)) {
    return {
      ok: false,
      status: 415,
      error: "unsupported_type",
      message: "Only web pages and text can be imported. Upload PDFs directly.",
    };
  }

  let raw: string;
  try {
    const buf = Buffer.from(await res.arrayBuffer()).subarray(0, MAX_BYTES);
    raw = buf.toString("utf8");
  } catch {
    return { ok: false, status: 502, error: "read_failed", message: "Couldn't read that page." };
  }

  const isHtml = /html|xml/.test(ctype) || /<html[\s>]/i.test(raw);
  const { title, body: text } = isHtml ? htmlToText(raw) : { title: "", body: raw.trim() };

  if (!text || text.length < 20) {
    return { ok: false, status: 422, error: "empty", message: "Couldn't extract readable text from that page." };
  }

  const heading = title || target.hostname;
  const trimmed = text.slice(0, MAX_TEXT_CHARS).trim();
  const note = `# ${heading}\n\n_Source: ${target.href}_\n\n${trimmed}\n`;

  const name = await uniqueName(title || target.hostname);
  try {
    await writeCorpusFile(name, note);
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: "write_failed",
      message: err instanceof Error ? err.message : String(err),
    };
  }

  return { ok: true, name, title: heading, excerpt: excerpt(trimmed, 280) };
}
