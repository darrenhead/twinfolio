// SSRF-safe page fetch for THEME generation. Keeps raw HTML, extracts brand
// signals (theme-color, frequent colors, CSS brand vars, og/title/description),
// and never writes to the corpus. Reuses the corpus fetcher's SSRF guard +
// manual-redirect loop so the security-critical logic stays in ONE place. Never
// throws — failures come back as `{ ok: false }` with a status + message.
import {
  validUrl,
  assertHostSafe,
  hostBlockedSync,
  htmlToText,
} from "@/lib/corpus/fetch-url";

const FETCH_TIMEOUT_MS = 12_000;
const MAX_BYTES = 3 * 1024 * 1024;

export type ThemeUrlSignal =
  | { ok: true; url: string; title: string; text: string; signals: string }
  | { ok: false; status: number; error: string; message: string };

/** Pull high-signal brand colors + meta from raw HTML (cheap regex, no parser). */
export function extractBrandSignals(html: string): string {
  const lines: string[] = [];

  const themeColor = /<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["']/i.exec(html);
  if (themeColor) lines.push(`theme-color: ${themeColor[1].trim()}`);

  const ogName = /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i.exec(html);
  if (ogName) lines.push(`site name: ${ogName[1].trim()}`);

  const desc = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i.exec(html);
  if (desc) lines.push(`description: ${desc[1].slice(0, 200).trim()}`);

  // Frequent colors from inline styles + <style> blocks.
  const colorRe = /#[0-9a-f]{3,8}\b|rgba?\([^)]+\)|oklch\([^)]+\)|hsla?\([^)]+\)/gi;
  const counts = new Map<string, number>();
  for (const m of html.matchAll(colorRe)) {
    const c = m[0].toLowerCase();
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([c]) => c);
  if (top.length) lines.push(`frequent colors: ${top.join(", ")}`);

  // Brand CSS custom properties.
  const vars = new Set<string>();
  for (const m of html.matchAll(/--(primary|brand|accent|background|foreground)\s*:\s*([^;{}"']+)/gi)) {
    vars.add(`--${m[1].toLowerCase()}: ${m[2].trim()}`);
  }
  if (vars.size) lines.push(`css vars: ${[...vars].slice(0, 6).join("; ")}`);

  return lines.length ? lines.join("\n") : "none";
}

export async function fetchUrlThemeSignal(rawUrl: string): Promise<ThemeUrlSignal> {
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
          "User-Agent": "TwinfolioBot/1.0 (+theme probe)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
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
      error: "url_fetch_failed",
      message: aborted ? "That page took too long to load." : "Couldn't reach that URL.",
    };
  }
  clearTimeout(timer);

  if (!res.ok) {
    return { ok: false, status: 502, error: "url_fetch_failed", message: `That page returned ${res.status}.` };
  }
  const ctype = (res.headers.get("content-type") ?? "").toLowerCase();
  if (ctype !== "" && !/text\/html|application\/xhtml/.test(ctype)) {
    return { ok: false, status: 415, error: "unsupported_type", message: "Only web pages can be themed from." };
  }

  let raw: string;
  try {
    raw = Buffer.from(await res.arrayBuffer()).subarray(0, MAX_BYTES).toString("utf8");
  } catch {
    return { ok: false, status: 502, error: "url_fetch_failed", message: "Couldn't read that page." };
  }

  const { title, body } = htmlToText(raw);
  if (!body || body.length < 20) {
    return { ok: false, status: 422, error: "empty", message: "Couldn't extract anything themeable from that page." };
  }

  return {
    ok: true,
    url: target.href,
    title: title || target.hostname,
    text: body,
    // Extract from RAW html — before htmlToText strips <head>/<style>.
    signals: extractBrandSignals(raw),
  };
}
