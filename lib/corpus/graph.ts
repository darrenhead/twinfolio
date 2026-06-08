// ─────────────────────────────────────────────────────────────────────────────
// graph.ts — the "digital twin map" model (PURE, deterministic, zero API calls).
//
// We draw the owner at the centre and connect everything we already know about
// them, derived entirely from existing data so it works with no keys and never
// drifts from the corpus:
//
//   you ─ documents ─ their markdown section headings (topics)
//      ╲ projects ─ shared tags
//
// Headings that repeat across documents collapse into one shared topic node, so
// the map naturally webs together (e.g. two notes that both have a "Philosophy"
// heading link through it). This is the structural floor; an optional LLM
// entity-extraction pass can enrich it later by appending nodes/edges of new
// kinds — the renderer is kind-agnostic, so nothing here needs to change.
// ─────────────────────────────────────────────────────────────────────────────

export type GraphNodeKind = "self" | "document" | "topic" | "project" | "tag";

export type GraphNode = {
  id: string;
  label: string;
  kind: GraphNodeKind;
  /** Admin link when the node is navigable (documents → editor, projects → doc/identity). */
  href?: string;
  /** Small secondary label, e.g. a file extension or project status. */
  meta?: string;
  /** Short "what's in here" blurb for the detail panel (doc excerpt / project description). */
  summary?: string;
  /** Optional node image — the owner's avatar on the self node. Falls back to a monogram. */
  image?: string;
};

export type GraphEdge = { source: string; target: string };

export type CorpusGraph = { nodes: GraphNode[]; edges: GraphEdge[] };

/** A corpus document as the builder needs it. `text` is null for binaries (PDF);
 *  `topics` are optional LLM-extracted entities (roles, employers, skills, …)
 *  used in addition to markdown headings, so a heading-less doc still webs. */
export type GraphDoc = { name: string; ext: string; text: string | null; topics?: string[] };

/** A project as the builder needs it (subset of the config project shape). */
export type GraphProject = {
  slug: string;
  name: string;
  tags: string[];
  status?: string;
  description?: string;
};

// Tunables — keep the map legible and the O(n²) layout cheap at portfolio scale.
const MAX_TOPICS_PER_DOC = 10;
const MAX_TOPICS_TOTAL = 60;
const MAX_TAGS_TOTAL = 40;
const TOPIC_MIN_LEN = 2;
const TOPIC_MAX_LEN = 48;

// Generic headings that carry no signal as connection points.
const TOPIC_STOPLIST = new Set([
  "overview",
  "introduction",
  "intro",
  "summary",
  "contents",
  "table of contents",
  "notes",
  "misc",
  "miscellaneous",
  "about",
  "background", // too generic to web on; per-doc structure still shows it as a doc
  "index",
  "tldr",
  "tl dr",
]);

/** Lowercase, collapse non-alphanumerics — the key that merges equivalent labels. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Strip the lightweight markdown that shows up inside heading text. */
function cleanHeading(raw: string): string {
  return raw
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // [text](url) → text
    .replace(/[#*_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Pull H2/H3 heading texts from markdown, skipping fenced code blocks. ATX
 * headings only (`## …`). Returns cleaned, de-duplicated (per doc) titles in
 * document order, capped to keep the map readable.
 */
export function extractHeadings(markdown: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  let inFence = false;
  for (const line of markdown.split(/\r?\n/)) {
    const fence = line.trimStart();
    if (fence.startsWith("```") || fence.startsWith("~~~")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const title = cleanHeading(m[2]);
    const key = norm(title);
    if (key.length < TOPIC_MIN_LEN || title.length > TOPIC_MAX_LEN) continue;
    if (/^\d+$/.test(key)) continue;
    if (TOPIC_STOPLIST.has(key)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(title);
    if (out.length >= MAX_TOPICS_PER_DOC) break;
  }
  return out;
}

/** Does a candidate topic label pass the quality bar? Mutates `seen` to dedupe.
 *  Shared by heading extraction and the LLM entity pass so both feed one set. */
function acceptTopic(title: string, seen: Set<string>): boolean {
  const key = norm(title);
  if (key.length < TOPIC_MIN_LEN || title.length > TOPIC_MAX_LEN) return false;
  if (/^\d+$/.test(key)) return false;
  if (TOPIC_STOPLIST.has(key)) return false;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
}

/** Per-doc topic labels: markdown H2/H3 headings PLUS any LLM-extracted entities,
 *  cleaned, de-duplicated, and capped. Lets a heading-less PDF (a résumé) still
 *  contribute topic nodes (its skills/employers/languages). */
function collectTopics(doc: GraphDoc): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const headings = doc.text ? extractHeadings(doc.text) : [];
  const entities = (doc.topics ?? []).map(cleanHeading);
  for (const title of [...headings, ...entities]) {
    if (out.length >= MAX_TOPICS_PER_DOC) break;
    if (acceptTopic(title, seen)) out.push(title);
  }
  return out;
}

/** A short plain-text blurb from a markdown doc — first prose, for the panel. */
export function excerpt(text: string, max = 220): string {
  const body = text
    .replace(/^---\n[\s\S]*?\n---\n/, "") // strip YAML frontmatter
    .split(/\r?\n/)
    .filter((line) => !/^\s*#{1,6}\s/.test(line) && !/^\s*[-=]{3,}\s*$/.test(line))
    .join(" ");
  const clean = cleanHeading(body).trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

/** Pretty display name for a corpus file (drop ext, de-kebab/snake, title-ish). */
export function prettyDocLabel(name: string): string {
  const stem = name.replace(/\.[^.]+$/, "");
  const friendly = stem.replace(/^project-/, "").replace(/[-_]+/g, " ").trim();
  if (!friendly) return name;
  // Capitalise the first letter only — keep acronyms/casing the author used.
  return friendly.charAt(0).toUpperCase() + friendly.slice(1);
}

/**
 * Build the twin map. Deterministic: same inputs → identical nodes/edges in a
 * stable order, so the layout seed (and any snapshot test) is reproducible.
 */
export function buildCorpusGraph(input: {
  ownerName: string;
  /** The owner's avatar (data URL / public path) — drawn inside the self node. */
  ownerAvatar?: string;
  docs: GraphDoc[];
  projects: GraphProject[];
}): CorpusGraph {
  const { ownerName, ownerAvatar, docs, projects } = input;

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeIds = new Set<string>();
  const edgeKeys = new Set<string>();

  const addNode = (n: GraphNode) => {
    if (nodeIds.has(n.id)) return;
    nodeIds.add(n.id);
    nodes.push(n);
  };
  const addEdge = (source: string, target: string) => {
    if (source === target) return;
    const key = source < target ? `${source}|${target}` : `${target}|${source}`;
    if (edgeKeys.has(key)) return;
    if (!nodeIds.has(source) || !nodeIds.has(target)) return;
    edgeKeys.add(key);
    edges.push({ source, target });
  };

  // Centre: the owner.
  const SELF = "self";
  addNode({ id: SELF, label: ownerName || "You", kind: "self", image: ownerAvatar || undefined });

  // Documents → the owner. Index by exact filename so projects can link theirs.
  const docNodeByName = new Map<string, string>();
  for (const doc of docs) {
    const id = `doc:${doc.name}`;
    docNodeByName.set(doc.name, id);
    addNode({
      id,
      label: prettyDocLabel(doc.name),
      kind: "document",
      href: `/admin/knowledge/${encodeURIComponent(doc.name)}`,
      meta: doc.ext.replace(/^\./, "").toUpperCase(),
      summary: doc.text ? excerpt(doc.text) : undefined,
    });
    addEdge(SELF, id);
  }

  // Topics: H2/H3 headings + LLM-extracted entities, merged across docs by
  // normalized label (so a PDF résumé with no headings still webs through its
  // skills/employers/languages, and shared topics collapse into one node).
  let topicCount = 0;
  for (const doc of docs) {
    for (const title of collectTopics(doc)) {
      const topicId = `topic:${norm(title)}`;
      if (!nodeIds.has(topicId)) {
        if (topicCount >= MAX_TOPICS_TOTAL) continue;
        addNode({ id: topicId, label: title, kind: "topic" });
        topicCount++;
      }
      addEdge(docNodeByName.get(doc.name)!, topicId);
    }
  }

  // Projects → the owner, plus their tags and (if present) their case-study doc.
  let tagCount = 0;
  for (const p of projects) {
    if (!p.slug && !p.name) continue;
    const projId = `project:${p.slug || norm(p.name)}`;
    const projDoc = `project-${p.slug}.md`;
    const linkedDoc = docNodeByName.get(projDoc);
    addNode({
      id: projId,
      label: p.name || p.slug,
      kind: "project",
      href: linkedDoc
        ? `/admin/knowledge/${encodeURIComponent(projDoc)}`
        : "/admin/knowledge/projects",
      meta: p.status,
      summary: p.description?.trim() || undefined,
    });
    addEdge(SELF, projId);
    if (linkedDoc) addEdge(projId, linkedDoc);

    for (const rawTag of p.tags ?? []) {
      const label = rawTag.trim();
      if (!label) continue;
      const tagId = `tag:${norm(label)}`;
      if (!nodeIds.has(tagId)) {
        if (tagCount >= MAX_TAGS_TOTAL) continue;
        addNode({ id: tagId, label, kind: "tag" });
        tagCount++;
      }
      addEdge(projId, tagId);
    }
  }

  return { nodes, edges };
}
