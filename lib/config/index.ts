import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_CONFIG, twinfolioConfigSchema, type TwinfolioConfig } from "./schema";

/**
 * The live config. Source of truth precedence (highest wins):
 *   env overrides  >  twinfolio.local.json  >  twinfolio.json  >  DEFAULT_CONFIG
 *
 * `twinfolio.local.json` is a gitignored, dev-only override: it lets the owner
 * keep their real twin on disk while the committed `twinfolio.json` stays a
 * generic example for the open-source repo. It's absent on a fresh clone / CI /
 * production (gitignored, never deployed), so it's a no-op there.
 *
 * This module reads the filesystem at load time, so it is SERVER-ONLY. Client
 * components must receive config values via props (server -> client), never by
 * importing this file. (See SPEC.md §7.)
 */

export const CONFIG_PATH = join(process.cwd(), "twinfolio.json");
/** Gitignored local override (the owner's real twin during dev). */
export const LOCAL_CONFIG_PATH = join(process.cwd(), "twinfolio.local.json");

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

function loadFile(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf-8"));
  } catch {
    return {}; // no file (or unreadable) -> skip this layer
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
  // defaults  <  twinfolio.json  <  twinfolio.local.json (gitignored, dev-only)
  const withJson = deepMerge(DEFAULT_CONFIG, loadFile(CONFIG_PATH));
  const merged = deepMerge(withJson, loadFile(LOCAL_CONFIG_PATH));
  const parsed = twinfolioConfigSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_CONFIG;
}

/**
 * `twinfolio.json` merged over defaults, WITHOUT env overrides. This is what
 * the /admin editor loads and persists, so env-derived values never get baked
 * back into twinfolio.json on save.
 */
export const configBase: TwinfolioConfig = buildBase();

/** Build-time snapshot (configBase + env). Used in production, where the
 *  serverless filesystem doesn't reliably contain twinfolio.json at runtime. */
const STATIC_CONFIG: TwinfolioConfig = applyEnvOverrides(configBase);

/** Read the config fresh from disk (twinfolio.json) with env overrides applied. */
function freshConfig(): TwinfolioConfig {
  try {
    return applyEnvOverrides(buildBase());
  } catch {
    return STATIC_CONFIG;
  }
}

/**
 * `config` — SERVER-ONLY (reads the filesystem).
 *
 * In DEVELOPMENT it re-reads `twinfolio.json` on access, so edits saved via the
 * /admin Studio (or by hand) appear on the next render with NO server restart.
 * In PRODUCTION it's the build-time snapshot (a deploy rebuilds it; the file
 * isn't reliably on the serverless fs). The Proxy keeps every existing
 * `config.*` call-site working unchanged.
 */
export const config: TwinfolioConfig =
  process.env.NODE_ENV === "development"
    ? (new Proxy({} as TwinfolioConfig, {
        get: (_t, prop) => freshConfig()[prop as keyof TwinfolioConfig],
        has: (_t, prop) => prop in (freshConfig() as object),
        ownKeys: () => Reflect.ownKeys(freshConfig() as object),
        getOwnPropertyDescriptor: (_t, prop) => ({
          enumerable: true,
          configurable: true,
          value: freshConfig()[prop as keyof TwinfolioConfig],
        }),
      }) as TwinfolioConfig)
    : STATIC_CONFIG;

/** Re-read the base config fresh from disk (no env), so the admin editor can
 * reflect a just-saved twinfolio.json without a process restart. */
export function readConfigFromDisk(): TwinfolioConfig {
  return buildBase();
}

export type { TwinfolioConfig } from "./schema";
