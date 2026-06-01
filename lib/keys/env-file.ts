/**
 * env-file.ts — read/write `.env.local` for in-UI key provisioning (SERVER-ONLY).
 *
 * Keys are secrets and must never land in twinfolio.json or git. In LOCAL DEV
 * the owner can save them here (`.env.local` is gitignored, and `next dev`
 * reloads .env files on change). In PRODUCTION the filesystem is read-only, so
 * `canWriteEnv()` is false and callers must refuse to write.
 *
 * Best-effort + degrade-safe: never throws on a missing file (treats it as
 * empty), preserves unrelated lines/comments on merge, and NEVER logs values.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ENV_LOCAL_PATH = join(process.cwd(), ".env.local");

/** Strip one layer of matching surrounding quotes from a raw value. */
function unquote(raw: string): string {
  const v = raw.trim();
  if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
    return v.slice(1, -1);
  }
  return v;
}

/** Quote a value for .env only when it contains characters that need it. */
function quoteIfNeeded(value: string): string {
  return /[\s#"'=]/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value;
}

/** True only in explicit local development (`next dev` sets NODE_ENV). */
export function canWriteEnv(): boolean {
  return process.env.NODE_ENV === "development";
}

/**
 * Parse `.env.local` into a flat record. Blank lines and `#` comments are
 * ignored; `export FOO=bar` is supported. Returns `{}` if the file is missing
 * or unreadable (never throws).
 */
export function readEnvLocal(): Record<string, string> {
  const out: Record<string, string> = {};
  let raw: string;
  try {
    raw = readFileSync(ENV_LOCAL_PATH, "utf-8");
  } catch {
    return out;
  }
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const withoutExport = trimmed.startsWith("export ") ? trimmed.slice(7).trim() : trimmed;
    const eq = withoutExport.indexOf("=");
    if (eq === -1) continue;
    const key = withoutExport.slice(0, eq).trim();
    if (!key) continue;
    out[key] = unquote(withoutExport.slice(eq + 1));
  }
  return out;
}

/**
 * Merge `updates` into `.env.local`, preserving existing lines/comments
 * best-effort. Existing keys are updated in place; new keys are appended;
 * the file is created if missing. Only call when `canWriteEnv()` is true.
 * Never logs the values it writes.
 */
export function setEnvLocalKeys(updates: Record<string, string>): void {
  const entries = Object.entries(updates).filter(([k]) => k.trim().length > 0);
  if (entries.length === 0) return;

  const pending = new Map(entries.map(([k, v]) => [k, v]));

  let existing = "";
  if (existsSync(ENV_LOCAL_PATH)) {
    try {
      existing = readFileSync(ENV_LOCAL_PATH, "utf-8");
    } catch {
      existing = "";
    }
  }

  const lines = existing.length ? existing.split(/\r?\n/) : [];
  const rewritten = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return line;
    const withoutExport = trimmed.startsWith("export ") ? trimmed.slice(7).trim() : trimmed;
    const eq = withoutExport.indexOf("=");
    if (eq === -1) return line;
    const key = withoutExport.slice(0, eq).trim();
    if (pending.has(key)) {
      const value = pending.get(key)!;
      pending.delete(key);
      return `${key}=${quoteIfNeeded(value)}`;
    }
    return line;
  });

  // Append any keys that weren't already present.
  for (const [key, value] of pending) {
    rewritten.push(`${key}=${quoteIfNeeded(value)}`);
  }

  // Keep a single trailing newline.
  let body = rewritten.join("\n").replace(/\n+$/, "");
  body += "\n";

  writeFileSync(ENV_LOCAL_PATH, body, "utf-8");
}

/**
 * Remove the given keys from `.env.local`, preserving unrelated lines/comments.
 * No-op if the file is missing. Only call when `canWriteEnv()` is true. Note:
 * the running process.env keeps the value until `next dev` reloads .env.
 */
export function removeEnvLocalKeys(names: string[]): void {
  const remove = new Set(names.filter((n) => n.trim().length > 0));
  if (remove.size === 0 || !existsSync(ENV_LOCAL_PATH)) return;

  let existing = "";
  try {
    existing = readFileSync(ENV_LOCAL_PATH, "utf-8");
  } catch {
    return;
  }

  const kept = existing.split(/\r?\n/).filter((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return true;
    const withoutExport = trimmed.startsWith("export ") ? trimmed.slice(7).trim() : trimmed;
    const eq = withoutExport.indexOf("=");
    if (eq === -1) return true;
    return !remove.has(withoutExport.slice(0, eq).trim());
  });

  let body = kept.join("\n").replace(/\n+$/, "");
  if (body.length) body += "\n";
  writeFileSync(ENV_LOCAL_PATH, body, "utf-8");
}

/** The error message shown when a write is attempted in production. */
export const PROD_WRITE_REFUSAL =
  "In production, set OPENROUTER_API_KEY / GEMINI_API_KEY in your host's environment variables (e.g. Vercel project settings).";
