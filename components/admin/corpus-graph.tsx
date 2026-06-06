"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Maximize2, Minus, Plus, X } from "lucide-react";

import type { CorpusGraph, GraphNode, GraphNodeKind } from "@/lib/corpus/graph";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The "digital twin map" — a hand-rolled SVG force-directed graph (the repo
 * forbids new deps, so no graph library). It draws the owner at the centre wired
 * to their documents, the topics inside them, their projects, and shared tags.
 *
 * Layout is a tiny velocity-Verlet simulation (O(n²) repulsion + edge springs +
 * centre gravity, with a per-step speed clamp so it can't diverge) settled
 * synchronously once via useMemo — fast at portfolio scale (≲150 nodes), pure
 * (no effects, no rAF, zero idle CPU). Clicking a node opens a detail panel that
 * explains it and lists its connections (click one to hop); drag relaxes
 * neighbours live; the background pans; the wheel or +/- zooms; arrow keys pan.
 *
 * Compiler-friendly by design: the settled layout is a memo, drag overrides are
 * state set only in handlers (a stale override self-invalidates by comparing its
 * base layout), and the mutable sim arrays live in a ref touched only in
 * handlers. The fixed viewBox scales to fit the container.
 */

// World coordinate space; the SVG viewBox scales this to the container.
const VBW = 880;
const VBH = 480;

// ── Simulation tunables (world units). ───────────────────────────────────────
const REPULSION = 5400;
const SPRING = 0.05;
const LINK_LEN = 62;
const GRAVITY = 0.028;
const DAMP = 0.82;
const MAX_SPEED = 48; // per-step displacement clamp — keeps the integrator stable
const SETTLE_TICKS = 300;
const DRAG_TICKS = 4;
const PAN_STEP = 36; // arrow-key pan, world units

const RADIUS: Record<GraphNodeKind, number> = {
  self: 17,
  project: 11,
  document: 9,
  topic: 6,
  tag: 5,
};

const NODE_CLASS: Record<GraphNodeKind, string> = {
  self: "fill-primary stroke-primary",
  project: "fill-primary/20 stroke-primary/80",
  document: "fill-foreground/10 stroke-foreground/55",
  topic: "fill-muted stroke-border",
  tag: "fill-background stroke-muted-foreground/55",
};

type GraphTranslate = ReturnType<typeof useTranslations>;

/** Singular kind label ("You", "Document", …) for the active locale. */
function kindLabel(t: GraphTranslate, kind: GraphNodeKind): string {
  return t(`graph.kind.${kind}.label`);
}

/** One-line explanation of a node kind for the detail panel. */
function kindBlurb(t: GraphTranslate, kind: GraphNodeKind): string {
  return t(`graph.kind.${kind}.blurb`);
}

const LEGEND: { kind: GraphNodeKind; labelKey: string }[] = [
  { kind: "self", labelKey: "graph.legend.self" },
  { kind: "document", labelKey: "graph.legend.documents" },
  { kind: "topic", labelKey: "graph.legend.topics" },
  { kind: "project", labelKey: "graph.legend.projects" },
  { kind: "tag", labelKey: "graph.legend.tags" },
];

// Order connection groups read top-to-bottom in the detail panel.
const GROUP_ORDER: GraphNodeKind[] = ["self", "project", "document", "topic", "tag"];

/** Two-letter monogram from a name ("Darren Head" → "DH") for the avatar fallback. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

type Sim = { px: Float64Array; py: Float64Array; vx: Float64Array; vy: Float64Array };
type Snapshot = { px: number[]; py: number[] };
type Transform = { x: number; y: number; k: number };

/** Deterministic golden-angle spiral seed (stable across SSR/CSR). */
function seedSnapshot(nodes: GraphNode[]): Snapshot {
  const cx = VBW / 2;
  const cy = VBH / 2;
  const spread = Math.min(VBW, VBH) / 2.4;
  const px: number[] = [];
  const py: number[] = [];
  const n = nodes.length;
  for (let i = 0; i < n; i++) {
    if (nodes[i].kind === "self") {
      px.push(cx);
      py.push(cy);
      continue;
    }
    const r = Math.sqrt(i / Math.max(1, n)) * spread;
    const theta = i * 2.399963229728653;
    px.push(cx + r * Math.cos(theta));
    py.push(cy + r * Math.sin(theta));
  }
  return { px, py };
}

/** One velocity-Verlet step over the arrays in place; `held` stays pinned. */
function step(s: Sim, links: [number, number][], held: number) {
  const { px, py, vx, vy } = s;
  const n = px.length;
  const cx = VBW / 2;
  const cy = VBH / 2;
  const ax = new Float64Array(n);
  const ay = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      let dx = px[i] - px[j];
      let dy = py[i] - py[j];
      let d2 = dx * dx + dy * dy;
      if (d2 < 0.01) {
        dx = (i - j) * 0.1 + 0.1;
        dy = 0.1;
        d2 = dx * dx + dy * dy;
      }
      const d = Math.sqrt(d2);
      const f = REPULSION / d2;
      const fx = (dx / d) * f;
      const fy = (dy / d) * f;
      ax[i] += fx;
      ay[i] += fy;
      ax[j] -= fx;
      ay[j] -= fy;
    }
  }
  for (const [a, b] of links) {
    const dx = px[b] - px[a];
    const dy = py[b] - py[a];
    const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
    const f = ((d - LINK_LEN) / d) * SPRING;
    const fx = dx * f;
    const fy = dy * f;
    ax[a] += fx;
    ay[a] += fy;
    ax[b] -= fx;
    ay[b] -= fy;
  }
  for (let i = 0; i < n; i++) {
    if (i === held) {
      vx[i] = 0;
      vy[i] = 0;
      continue;
    }
    ax[i] += (cx - px[i]) * GRAVITY;
    ay[i] += (cy - py[i]) * GRAVITY;
    let nvx = (vx[i] + ax[i]) * DAMP;
    let nvy = (vy[i] + ay[i]) * DAMP;
    const sp = Math.sqrt(nvx * nvx + nvy * nvy);
    if (sp > MAX_SPEED) {
      const scale = MAX_SPEED / sp;
      nvx *= scale;
      nvy *= scale;
    }
    vx[i] = nvx;
    vy[i] = nvy;
    px[i] += nvx;
    py[i] += nvy;
  }
}

function snapshot(s: Sim): Snapshot {
  return { px: Array.from(s.px), py: Array.from(s.py) };
}

/** Seed + settle a full layout. Pure — safe to call from useMemo. */
function settle(nodes: GraphNode[], links: [number, number][]): Snapshot {
  const seed = seedSnapshot(nodes);
  const s: Sim = {
    px: Float64Array.from(seed.px),
    py: Float64Array.from(seed.py),
    vx: new Float64Array(nodes.length),
    vy: new Float64Array(nodes.length),
  };
  for (let t = 0; t < SETTLE_TICKS; t++) step(s, links, -1);
  return snapshot(s);
}

export function CorpusGraph({ graph, className }: { graph: CorpusGraph; className?: string }) {
  const router = useRouter();
  const t = useTranslations("adminKnowledge");
  const containerRef = React.useRef<HTMLDivElement>(null);

  const { nodes, links, neighbors, nodeById } = React.useMemo(() => {
    const idx = new Map<string, number>();
    const byId = new Map<string, GraphNode>();
    graph.nodes.forEach((n, i) => {
      idx.set(n.id, i);
      byId.set(n.id, n);
    });
    const pairs: [number, number][] = [];
    const nb = new Map<string, Set<string>>();
    graph.nodes.forEach((n) => nb.set(n.id, new Set()));
    for (const e of graph.edges) {
      const a = idx.get(e.source);
      const b = idx.get(e.target);
      if (a == null || b == null) continue;
      pairs.push([a, b]);
      nb.get(e.source)!.add(e.target);
      nb.get(e.target)!.add(e.source);
    }
    return { nodes: graph.nodes, links: pairs, neighbors: nb, nodeById: byId };
  }, [graph]);

  const baseLayout = React.useMemo(() => settle(nodes, links), [nodes, links]);

  const [drag, setDrag] = React.useState<{ base: Snapshot; snap: Snapshot } | null>(null);
  const [transform, setTransform] = React.useState<Transform>({ x: 0, y: 0, k: 1 });
  const [hovered, setHovered] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);

  const simRef = React.useRef<Sim | null>(null);
  const dragRef = React.useRef<{ kind: "node" | "pan"; index: number; startX: number; startY: number; moved: boolean } | null>(
    null,
  );

  const layout = drag && drag.base === baseLayout ? drag.snap : baseLayout;

  const metrics = () => {
    const rect = containerRef.current?.getBoundingClientRect();
    const rw = rect?.width ?? VBW;
    const rh = rect?.height ?? VBH;
    const vbScale = Math.min(rw / VBW, rh / VBH) || 1;
    return {
      left: rect?.left ?? 0,
      top: rect?.top ?? 0,
      offX: (rw - VBW * vbScale) / 2,
      offY: (rh - VBH * vbScale) / 2,
      vbScale,
    };
  };

  const toWorld = (clientX: number, clientY: number) => {
    const m = metrics();
    const vbx = (clientX - m.left - m.offX) / m.vbScale;
    const vby = (clientY - m.top - m.offY) / m.vbScale;
    return { x: (vbx - transform.x) / transform.k, y: (vby - transform.y) / transform.k };
  };

  const onNodePointerDown = (e: React.PointerEvent, index: number) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const n = nodes.length;
    simRef.current = {
      px: Float64Array.from(layout.px),
      py: Float64Array.from(layout.py),
      vx: new Float64Array(n),
      vy: new Float64Array(n),
    };
    dragRef.current = { kind: "node", index, startX: e.clientX, startY: e.clientY, moved: false };
  };

  const onBackgroundPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = { kind: "pan", index: -1, startX: e.clientX, startY: e.clientY, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (Math.abs(e.clientX - d.startX) > 3 || Math.abs(e.clientY - d.startY) > 3) d.moved = true;
    if (d.kind === "node") {
      const s = simRef.current;
      if (!s) return;
      const w = toWorld(e.clientX, e.clientY);
      s.px[d.index] = w.x;
      s.py[d.index] = w.y;
      s.vx[d.index] = 0;
      s.vy[d.index] = 0;
      for (let t = 0; t < DRAG_TICKS; t++) step(s, links, d.index);
      setDrag({ base: baseLayout, snap: snapshot(s) });
    } else {
      const vbScale = metrics().vbScale;
      setTransform((prev) => ({ x: prev.x + e.movementX / vbScale, y: prev.y + e.movementY / vbScale, k: prev.k }));
    }
  };

  const endDrag = () => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    if (!d.moved) {
      // A click (not a drag): select a node, or clear the panel on empty space.
      if (d.kind === "node") setSelected(nodes[d.index]?.id ?? null);
      else setSelected(null);
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    const m = metrics();
    const vbx = (e.clientX - m.left - m.offX) / m.vbScale;
    const vby = (e.clientY - m.top - m.offY) / m.vbScale;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setTransform((prev) => {
      const k = Math.min(2.6, Math.max(0.35, prev.k * factor));
      return { x: vbx - ((vbx - prev.x) / prev.k) * k, y: vby - ((vby - prev.y) / prev.k) * k, k };
    });
  };

  const zoomBy = (factor: number) => {
    const cx = VBW / 2;
    const cy = VBH / 2;
    setTransform((prev) => {
      const k = Math.min(2.6, Math.max(0.35, prev.k * factor));
      return { x: cx - ((cx - prev.x) / prev.k) * k, y: cy - ((cy - prev.y) / prev.k) * k, k };
    });
  };

  const resetView = () => setTransform({ x: 0, y: 0, k: 1 });

  // Arrow keys pan, +/- zoom when the canvas itself holds focus.
  const onCanvasKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowUp") setTransform((p) => ({ ...p, y: p.y + PAN_STEP }));
    else if (e.key === "ArrowDown") setTransform((p) => ({ ...p, y: p.y - PAN_STEP }));
    else if (e.key === "ArrowLeft") setTransform((p) => ({ ...p, x: p.x + PAN_STEP }));
    else if (e.key === "ArrowRight") setTransform((p) => ({ ...p, x: p.x - PAN_STEP }));
    else if (e.key === "+" || e.key === "=") zoomBy(1.2);
    else if (e.key === "-") zoomBy(1 / 1.2);
    else if (e.key === "Escape") setSelected(null);
    else return;
    e.preventDefault();
  };

  // Spotlight: the focused/selected node + its neighbours.
  const focusId = hovered ?? selected;
  const activeSet = React.useMemo(() => {
    if (!focusId) return null;
    const s = new Set<string>([focusId]);
    for (const id of neighbors.get(focusId) ?? []) s.add(id);
    return s;
  }, [focusId, neighbors]);

  const ready = layout.px.length === nodes.length;
  const showAllLabels = nodes.length <= 26;
  const docCount = nodes.filter((n) => n.kind === "document").length;
  const selectedNode = selected ? nodeById.get(selected) : undefined;

  return (
    <div
      ref={containerRef}
      className={cn(
        "bg-muted/20 relative h-[420px] w-full touch-none overflow-hidden rounded-xl border border-border md:h-[520px]",
        className,
      )}
    >
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${VBW} ${VBH}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        tabIndex={0}
        aria-label={t("graph.canvasAria", { nodeCount: nodes.length, docCount })}
        className="focus-visible:ring-ring/40 block cursor-grab select-none outline-none focus-visible:ring-2 focus-visible:ring-inset active:cursor-grabbing"
        onPointerDown={onBackgroundPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onWheel={onWheel}
        onKeyDown={onCanvasKeyDown}
      >
        <rect x={0} y={0} width={VBW} height={VBH} fill="transparent" />
        <g
          transform={`translate(${transform.x} ${transform.y}) scale(${transform.k})`}
          className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-700"
        >
          {ready
            ? links.map(([a, b], i) => {
                const active = !activeSet || (activeSet.has(nodes[a].id) && activeSet.has(nodes[b].id));
                return (
                  <line
                    key={i}
                    x1={layout.px[a]}
                    y1={layout.py[a]}
                    x2={layout.px[b]}
                    y2={layout.py[b]}
                    strokeWidth={1}
                    className={cn(
                      "transition-opacity",
                      activeSet && active ? "stroke-primary/50" : active ? "stroke-foreground/20" : "stroke-foreground/5",
                    )}
                  />
                );
              })
            : null}

          {ready
            ? nodes.map((node, i) => {
                const active = !activeSet || activeSet.has(node.id);
                const isSelected = node.id === selected;
                const r = RADIUS[node.kind];
                const showLabel =
                  node.kind === "self" ||
                  node.kind === "project" ||
                  node.kind === "document" ||
                  showAllLabels ||
                  isSelected ||
                  (activeSet?.has(node.id) ?? false);
                return (
                  <g
                    key={node.id}
                    transform={`translate(${layout.px[i]} ${layout.py[i]})`}
                    className={cn(
                      "transition-opacity outline-none [&:focus-visible>circle]:stroke-ring [&:focus-visible>circle]:stroke-[3px]",
                      active ? "opacity-100" : "opacity-25",
                    )}
                    onPointerDown={(e) => onNodePointerDown(e, i)}
                    onPointerEnter={() => setHovered(node.id)}
                    onPointerLeave={() => setHovered((h) => (h === node.id ? null : h))}
                    onFocus={() => setHovered(node.id)}
                    onBlur={() => setHovered((h) => (h === node.id ? null : h))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelected(node.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${kindLabel(t, node.kind)}: ${node.label}`}
                    style={{ cursor: "pointer" }}
                  >
                    {node.image ? (
                      // Avatar node (the owner): photo clipped to the circle, with
                      // a colored ring. Falls back to the monogram branch when no
                      // image is set.
                      <>
                        <clipPath id={`twinmap-clip-${i}`}>
                          <circle r={r} />
                        </clipPath>
                        <image
                          href={node.image}
                          x={-r}
                          y={-r}
                          width={2 * r}
                          height={2 * r}
                          clipPath={`url(#twinmap-clip-${i})`}
                          preserveAspectRatio="xMidYMid slice"
                        />
                        <circle
                          r={r}
                          fill="none"
                          strokeWidth={isSelected ? 3 : 2}
                          className={cn(
                            "stroke-primary outline-none [stroke-linejoin:round]",
                            isSelected && "stroke-ring",
                          )}
                        />
                      </>
                    ) : node.kind === "self" ? (
                      // No avatar → graceful monogram fallback on the brand color.
                      <>
                        <circle
                          r={r}
                          strokeWidth={isSelected ? 3 : 2}
                          className={cn(
                            NODE_CLASS.self,
                            "outline-none [stroke-linejoin:round]",
                            isSelected && "stroke-ring",
                          )}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          className="fill-primary-foreground pointer-events-none select-none text-[11px] font-semibold"
                        >
                          {initials(node.label)}
                        </text>
                      </>
                    ) : (
                      <circle
                        r={r}
                        strokeWidth={isSelected ? 3 : 1.5}
                        className={cn(
                          NODE_CLASS[node.kind],
                          "outline-none [stroke-linejoin:round]",
                          isSelected && "stroke-ring",
                        )}
                      />
                    )}
                    {showLabel ? (
                      <text
                        x={0}
                        y={r + 11}
                        textAnchor="middle"
                        className={cn(
                          "pointer-events-none select-none",
                          node.kind === "self"
                            ? "fill-foreground text-[12px] font-semibold"
                            : node.kind === "project"
                              ? "fill-foreground text-[10.5px] font-medium"
                              : "fill-muted-foreground text-[9.5px]",
                        )}
                        style={{ paintOrder: "stroke" }}
                        stroke="var(--background)"
                        strokeWidth={3}
                      >
                        {truncate(node.label, node.kind === "self" ? 28 : 22)}
                      </text>
                    ) : null}
                  </g>
                );
              })
            : null}
        </g>
      </svg>

      {/* Legend */}
      <div className="bg-background/70 pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-3 gap-y-1 rounded-lg border border-border px-2.5 py-1.5 text-[11px] backdrop-blur-sm">
        {LEGEND.map((l) => (
          <span key={l.kind} className="text-muted-foreground flex items-center gap-1.5">
            <span className={cn("inline-block size-2.5 rounded-full border", swatch(l.kind))} />
            {t(l.labelKey)}
          </span>
        ))}
      </div>

      {/* Zoom controls */}
      <div className="absolute top-3 right-3 flex flex-col gap-1">
        <ControlButton label={t("graph.zoomIn")} onClick={() => zoomBy(1.2)}>
          <Plus className="size-4" aria-hidden />
        </ControlButton>
        <ControlButton label={t("graph.zoomOut")} onClick={() => zoomBy(1 / 1.2)}>
          <Minus className="size-4" aria-hidden />
        </ControlButton>
        <ControlButton label={t("graph.resetView")} onClick={resetView}>
          <Maximize2 className="size-4" aria-hidden />
        </ControlButton>
      </div>

      {/* Detail panel */}
      {selectedNode ? (
        <DetailPanel
          node={selectedNode}
          neighbors={[...(neighbors.get(selectedNode.id) ?? [])]
            .map((id) => nodeById.get(id))
            .filter((n): n is GraphNode => Boolean(n))}
          onSelect={setSelected}
          onClose={() => setSelected(null)}
          onOpen={(href) => router.push(href)}
        />
      ) : null}
    </div>
  );
}

function DetailPanel({
  node,
  neighbors,
  onSelect,
  onClose,
  onOpen,
}: {
  node: GraphNode;
  neighbors: GraphNode[];
  onSelect: (id: string) => void;
  onClose: () => void;
  onOpen: (href: string) => void;
}) {
  const t = useTranslations("adminKnowledge");
  // Show real links only — exclude "self" (everything connects to you, so the
  // chip is noise). The summary sentence states the node's reach at a glance.
  const linked = neighbors.filter((n) => n.kind !== "self");
  const groups = GROUP_ORDER.filter((k) => k !== "self")
    .map((kind) => ({ kind, items: linked.filter((n) => n.kind === kind) }))
    .filter((g) => g.items.length > 0);
  const connectionSummary =
    groups.length > 0
      ? t("graph.linkedTo", {
          list: groups
            .map((g) => t(`graph.countLabel.${g.kind}`, { count: g.items.length }))
            .join(" · "),
        })
      : node.kind === "self"
        ? null
        : t("graph.standalone");

  return (
    <aside
      role="dialog"
      aria-label={t("graph.detailsAria", { kind: kindLabel(t, node.kind), label: node.label })}
      className="bg-background/95 motion-safe:animate-in motion-safe:slide-in-from-right-3 motion-safe:fade-in-0 motion-safe:duration-200 absolute inset-y-0 right-0 flex w-[280px] max-w-[85%] flex-col border-s border-border backdrop-blur-sm"
    >
      <div className="flex items-start justify-between gap-2 border-b border-border p-4">
        <div className="min-w-0">
          <Badge variant="secondary" className="mb-1.5 text-[10px] uppercase">
            {kindLabel(t, node.kind)}
          </Badge>
          <h3 className="text-foreground truncate text-sm font-semibold" title={node.label}>
            {node.label}
          </h3>
          {node.meta ? (
            <p className="text-muted-foreground mt-0.5 text-[11px] uppercase tracking-wide">
              {node.meta}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("graph.closeDetails")}
          className="text-muted-foreground hover:text-foreground hover:bg-accent -me-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md transition-colors"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <p className="text-muted-foreground text-xs leading-relaxed">{kindBlurb(t, node.kind)}</p>

        {connectionSummary ? (
          <p className="text-foreground/80 text-xs font-medium leading-relaxed">{connectionSummary}</p>
        ) : null}

        {node.summary ? (
          <p className="text-foreground/90 text-[13px] leading-relaxed">{node.summary}</p>
        ) : null}

        {groups.map((g) => (
          <div key={g.kind} className="space-y-1.5">
            <p className="text-muted-foreground text-[11px] font-medium uppercase tracking-wide">
              {t(`graph.groupHeading.${g.kind}`, { count: g.items.length })} · {g.items.length}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {g.items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => onSelect(it.id)}
                  className="bg-muted/60 text-foreground hover:bg-accent max-w-full truncate rounded-md px-2 py-1 text-xs transition-colors"
                  title={it.label}
                >
                  {it.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {node.href ? (
        <div className="border-t border-border p-4">
          <Button type="button" size="sm" className="w-full" onClick={() => onOpen(node.href!)}>
            <ArrowUpRight className="size-4" aria-hidden />
            {node.kind === "document" ? t("graph.openDocument") : t("graph.open")}
          </Button>
        </div>
      ) : null}
    </aside>
  );
}

function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="bg-background/80 text-muted-foreground hover:text-foreground hover:bg-accent flex size-8 items-center justify-center rounded-md border border-border backdrop-blur-sm transition-colors"
    >
      {children}
    </button>
  );
}

function swatch(kind: GraphNodeKind): string {
  switch (kind) {
    case "self":
      return "bg-primary border-primary";
    case "project":
      return "bg-primary/20 border-primary/80";
    case "document":
      return "bg-foreground/10 border-foreground/55";
    case "topic":
      return "bg-muted border-border";
    case "tag":
      return "bg-background border-muted-foreground/55";
  }
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
