import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_CONFIG, twinfolioConfigSchema, type TwinfolioConfig } from "./schema";

/**
 * The live config. Source of truth precedence (highest wins):
 *   env overrides  >  twinfolio.json  >  DEFAULT_CONFIG
 *
 * This module reads the filesystem at load time, so it is SERVER-ONLY. Client
 * components must receive config values via props (server -> client), never by
 * importing this file. (See SPEC.md §7.)
 */

export const CONFIG_PATH = join(process.cwd(), "twinfolio.json");

type Json = Record<string, unknown>;

function isObject(v: unknown): v is Json {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Deep-merge `source` over `target` (arrays are replaced, not concatenated). */
function deepMerge<T>(target: T, source: unknown): T {
  if (!isObject(source) || !isObject(target)) return (source as T) ?? target;
  const out: Json = { ...(target as Json) };
  for (const [key, value] of Object.entries(source)) {
    const current = (target as Json)[key];
    out[key] = isObject(value) && isObject(current) ? deepMerge(current, value) : value;
  }
  return out as T;
}

function loadFile(): unknown {
  try {
    return JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
  } catch {
    return {}; // no file (or unreadable) -> defaults only
  }
}

function applyEnvOverrides(c: TwinfolioConfig): TwinfolioConfig {
  const env = process.env;
  return {
    ...c,
    site: {
      ...c.site,
      name: env.NEXT_PUBLIC_SITE_NAME || c.site.name,
      url: env.NEXT_PUBLIC_SITE_URL || c.site.url,
    },
    persona: {
      ...c.persona,
      name: env.PERSONA_NAME || c.persona.name,
      role: env.PERSONA_ROLE || c.persona.role,
      positioning: env.PERSONA_POSITIONING || c.persona.positioning,
    },
    models: {
      ...c.models,
      default: env.OPENROUTER_MODEL || c.models.default,
    },
    usage: {
      ...c.usage,
      enabled: env.USAGE_LIMIT_ENABLED ? env.USAGE_LIMIT_ENABLED !== "false" : c.usage.enabled,
    },
    rag: {
      ...c.rag,
      backend: (env.RAG_BACKEND as TwinfolioConfig["rag"]["backend"]) || c.rag.backend,
      storeName: env.GEMINI_FILE_SEARCH_STORE_NAME || c.rag.storeName,
      retrievalModel: env.RAG_RETRIEVAL_MODEL || c.rag.retrievalModel,
    },
  };
}

function buildBase(): TwinfolioConfig {
  const merged = deepMerge(DEFAULT_CONFIG, loadFile());
  const parsed = twinfolioConfigSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_CONFIG;
}

/**
 * `twinfolio.json` merged over defaults, WITHOUT env overrides. This is what
 * the /admin editor loads and persists, so env-derived values never get baked
 * back into twinfolio.json on save.
 */
export const configBase: TwinfolioConfig = buildBase();

/**
 * Rendering config: `configBase` with env overrides applied. Env wins for the
 * running process (e.g. NEXT_PUBLIC_SITE_URL on the deployed host), but those
 * values are display-only and never written to disk.
 */
export const config: TwinfolioConfig = applyEnvOverrides(configBase);

/** Re-read the base config fresh from disk (no env), so the admin editor can
 * reflect a just-saved twinfolio.json without a process restart. */
export function readConfigFromDisk(): TwinfolioConfig {
  return buildBase();
}

export type { TwinfolioConfig } from "./schema";
