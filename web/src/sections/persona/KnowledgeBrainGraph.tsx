"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  ArrowUpRight,
  Download,
  Pause,
  Play,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import {
  BRAIN_CATEGORY_META,
  BrainCategory,
  BrainEdge,
  BrainNode,
} from "./personaGraphBuilder";
import { cn } from "@opal/utils";

interface GraphPoint {
  x: number;
  y: number;
}

const CATEGORY_ORDER: BrainCategory[] = [
  "people",
  "organisation",
  "projects",
  "topics",
  "preferences",
  "files",
];

function computeClusterLayout(
  nodes: BrainNode[],
  edges: BrainEdge[]
): Map<string, GraphPoint> {
  const coords = new Map<string, GraphPoint>();
  const cx = 440;
  const cy = 235;

  const root = nodes.find((n) => n.isRoot);
  if (root) {
    coords.set(root.id, { x: cx, y: cy });
  }

  const hubs = nodes.filter((n) => n.isHub);
  hubs.forEach((hub, idx) => {
    const angle = (idx / Math.max(hubs.length, 1)) * Math.PI * 2 - Math.PI / 2;
    coords.set(hub.id, {
      x: cx + Math.cos(angle) * 120,
      y: cy + Math.sin(angle) * 95,
    });
  });

  // Group children around their connected hub or root
  const parentMap = new Map<string, string>();
  for (const e of edges) {
    if (!parentMap.has(e.target)) {
      parentMap.set(e.target, e.source);
    }
  }

  const childrenByParent = new Map<string, BrainNode[]>();
  for (const node of nodes) {
    if (node.isRoot || node.isHub) continue;
    const parentId = parentMap.get(node.id) ?? root?.id ?? "user-root";
    const list = childrenByParent.get(parentId) ?? [];
    list.push(node);
    childrenByParent.set(parentId, list);
  }

  childrenByParent.forEach((children, parentId) => {
    const parentPt = coords.get(parentId) ?? { x: cx, y: cy };
    const baseAngle = Math.atan2(parentPt.y - cy, parentPt.x - cx);
    const spread = Math.PI * 1.15;
    children.forEach((child, idx) => {
      const ratio =
        children.length === 1 ? 0 : idx / (children.length - 1) - 0.5;
      const angle = baseAngle + ratio * spread;
      const dist = 105 + (idx % 2) * 38;
      coords.set(child.id, {
        x: Math.max(60, Math.min(820, parentPt.x + Math.cos(angle) * dist)),
        y: Math.max(38, Math.min(432, parentPt.y + Math.sin(angle) * dist)),
      });
    });
  });

  return coords;
}

export default function KnowledgeBrainGraph({
  nodes,
  edges,
  learningEnabled,
  lastLearnedAt,
  isRefreshing,
  memoriesCount,
  onToggleLearning,
  onRebuild,
  onClearMemories,
}: {
  nodes: BrainNode[];
  edges: BrainEdge[];
  learningEnabled: boolean;
  lastLearnedAt: string;
  isRefreshing: boolean;
  memoriesCount: number;
  onToggleLearning: () => Promise<void>;
  onRebuild: () => Promise<void>;
  onClearMemories: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<BrainCategory | "all">(
    "all"
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggedOffsets, setDraggedOffsets] = useState<
    Record<string, { dx: number; dy: number }>
  >({});
  const [confirmClear, setConfirmClear] = useState(false);

  const basePositions = useMemo(
    () => computeClusterLayout(nodes, edges),
    [nodes, edges]
  );

  const filteredNodes = useMemo(() => {
    const term = search.trim().toLowerCase();
    return nodes.filter((n) => {
      if (activeCategory !== "all" && n.category !== activeCategory && !n.isRoot) {
        return false;
      }
      if (!term) return true;
      return (
        n.label.toLowerCase().includes(term) ||
        (n.subtitle ?? "").toLowerCase().includes(term) ||
        n.description.toLowerCase().includes(term)
      );
    });
  }, [nodes, activeCategory, search]);

  const visibleNodeIds = useMemo(
    () => new Set(filteredNodes.map((n) => n.id)),
    [filteredNodes]
  );

  const visibleEdges = useMemo(
    () =>
      edges.filter(
        (e) => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target)
      ),
    [edges, visibleNodeIds]
  );

  const focusId = hoveredId ?? selectedId;

  const connectedToFocus = useMemo(() => {
    const set = new Set<string>();
    if (!focusId) return set;
    set.add(focusId);
    for (const e of visibleEdges) {
      if (e.source === focusId) set.add(e.target);
      if (e.target === focusId) set.add(e.source);
    }
    return set;
  }, [focusId, visibleEdges]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === (selectedId ?? hoveredId)) ?? null,
    [nodes, selectedId, hoveredId]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<BrainCategory, number> = {
      people: 0,
      organisation: 0,
      projects: 0,
      topics: 0,
      preferences: 0,
      files: 0,
    };
    for (const n of nodes) {
      counts[n.category] += 1;
    }
    return counts;
  }, [nodes]);

  const handleExportJson = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      learning_enabled: learningEnabled,
      stats: {
        nodes: nodes.length,
        links: edges.length,
        memories: memoriesCount,
      },
      nodes,
      edges,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qcore-knowledge-brain-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getNodePoint = (id: string): GraphPoint => {
    const base = basePositions.get(id) ?? { x: 440, y: 235 };
    const off = draggedOffsets[id];
    return off ? { x: base.x + off.dx, y: base.y + off.dy } : base;
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-03" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your brain..."
            className="w-full rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 pl-8 pr-3 py-1.5 text-xs text-text-05 placeholder:text-text-02 focus:outline-none focus:border-[#343CED]"
          />
        </div>

        <button
          type="button"
          onClick={() => void onToggleLearning()}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-12 border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
            learningEnabled
              ? "border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 text-text-04 hover:bg-[#F5F3EC]"
              : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
          )}
        >
          {learningEnabled ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              <span>Pause learning</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              <span>Resume learning</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => void onRebuild()}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 hover:bg-[#F5F3EC] dark:hover:bg-background-tint-02 px-3 py-1.5 text-xs font-semibold text-text-04 transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
          />
          <span>Rebuild from workspace data</span>
        </button>

        <button
          type="button"
          onClick={handleExportJson}
          className="inline-flex items-center gap-1.5 rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 hover:bg-[#F5F3EC] dark:hover:bg-background-tint-02 px-3 py-1.5 text-xs font-semibold text-text-04 transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export (JSON)</span>
        </button>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            disabled={memoriesCount === 0}
            className="inline-flex items-center gap-1.5 rounded-12 border border-red-500/25 bg-red-500/5 hover:bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Forget memories</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-1.5 rounded-12 border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs">
            <span className="font-medium text-red-700 dark:text-red-300">
              Clear {memoriesCount} saved memories?
            </span>
            <button
              type="button"
              onClick={async () => {
                await onClearMemories();
                setConfirmClear(false);
              }}
              className="rounded-08 bg-red-600 text-white px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="rounded-08 bg-white dark:bg-background-neutral-00 border border-border-01 px-2 py-0.5 text-[11px] font-medium text-text-04 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
            activeCategory === "all"
              ? "bg-[#343CED] text-white"
              : "bg-[#F5F3EC] dark:bg-background-tint-01 text-text-04 hover:bg-[#EAE6DA]"
          )}
        >
          <span>All</span>
          <span className="font-mono opacity-80">{nodes.length}</span>
        </button>

        {CATEGORY_ORDER.map((cat) => {
          const meta = BRAIN_CATEGORY_META[cat];
          const selected = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                selected
                  ? "border-[#343CED] bg-[#343CED]/10 text-[#343CED] dark:text-[#8B94FF]"
                  : "border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 text-text-04 hover:bg-[#F5F3EC]"
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              <span>{meta.label}</span>
              <span className="font-mono text-[10px] text-text-03">
                {categoryCounts[cat]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Telemetry Summary Line */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-text-03 px-0.5">
        <span>
          Entities <strong className="text-text-05 font-mono">{filteredNodes.length}</strong>
        </span>
        <span>
          Links <strong className="text-text-05 font-mono">{visibleEdges.length}</strong>
        </span>
        <span>
          Saved memories <strong className="text-text-05 font-mono">{memoriesCount}</strong>
        </span>
        <span>
          Last synced <strong className="text-text-05">{lastLearnedAt}</strong>
        </span>
      </div>

      {/* Force / Constellation Network Canvas */}
      <div className="relative w-full overflow-hidden rounded-16 border border-[#E6E3DA] dark:border-border-01 bg-[#FCFCFA] dark:bg-[#0E1018]">
        <svg
          viewBox="0 0 880 470"
          className="w-full h-[430px] select-none"
          role="img"
          aria-label="Knowledge brain entity relations graph"
        >
          {/* Graph Edges */}
          {visibleEdges.map((edge) => {
            const p1 = getNodePoint(edge.source);
            const p2 = getNodePoint(edge.target);
            const isHighlighted =
              focusId !== null &&
              (edge.source === focusId || edge.target === focusId);
            const dimmed = focusId !== null && !isHighlighted;
            return (
              <line
                key={edge.id}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                className="pointer-events-none"
                stroke={isHighlighted ? "#141414" : "#CFCAC0"}
                strokeWidth={isHighlighted ? 2.2 : 1}
                strokeOpacity={dimmed ? 0.22 : isHighlighted ? 0.95 : 0.65}
              />
            );
          })}

          {/* Graph Nodes */}
          {filteredNodes.map((node) => {
            const pt = getNodePoint(node.id);
            const color = BRAIN_CATEGORY_META[node.category].color;
            const radius = node.isRoot ? 13 : node.isHub ? 9 : 6;
            const isFocused = focusId === node.id;
            const isConnected = connectedToFocus.has(node.id);
            const dimmed = focusId !== null && !isConnected;

            return (
              <g
                key={node.id}
                transform={`translate(${pt.x}, ${pt.y})`}
                className="cursor-pointer"
                style={{ opacity: dimmed ? 0.28 : 1 }}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => setSelectedId(node.id)}
                onDoubleClick={() =>
                  setDraggedOffsets((prev) => {
                    const copy = { ...prev };
                    delete copy[node.id];
                    return copy;
                  })
                }
              >
                <circle
                  r={radius + (isFocused ? 4 : 0)}
                  fill={color}
                  fillOpacity={isFocused ? 0.18 : 0.08}
                />
                <circle
                  r={radius}
                  fill={color}
                  stroke={isFocused ? "#141414" : "#FFFFFF"}
                  strokeWidth={isFocused ? 2.5 : 1.5}
                />
                <text
                  x={radius + 6}
                  y={3.5}
                  fontSize={isFocused || node.isRoot || node.isHub ? 11.5 : 10}
                  fontWeight={isFocused || node.isRoot || node.isHub ? 700 : 500}
                  fill={isFocused ? "#141414" : "#5C5A54"}
                  className="dark:fill-white/85 pointer-events-none"
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Bottom Legend inside canvas */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E3DA] dark:border-border-01 bg-[#FAF9F6]/90 dark:bg-background-neutral-00/80 px-4 py-2 text-[11px] text-text-03">
          <div className="flex flex-wrap items-center gap-3">
            {CATEGORY_ORDER.map((cat) => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: BRAIN_CATEGORY_META[cat].color }}
                />
                <span>{BRAIN_CATEGORY_META[cat].label}</span>
              </span>
            ))}
          </div>
          <span className="font-mono text-[10px]">
            {filteredNodes.length} / {nodes.length} nodes visible
          </span>
        </div>
      </div>

      {/* Selected Entity Detail Strip */}
      {selectedNode && (
        <div className="rounded-16 border border-[#E6E3DA] dark:border-border-01 bg-[#F7F5EF] dark:bg-background-tint-01 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="mt-1 h-2.5 w-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: BRAIN_CATEGORY_META[selectedNode.category].color,
              }}
            />
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-text-05">
                  {selectedNode.label}
                </span>
                <span className="rounded-full border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 px-2 py-0.5 text-[10px] font-medium text-text-03">
                  {BRAIN_CATEGORY_META[selectedNode.category].label}
                </span>
                <span className="text-[10px] text-text-03">
                  Source: {selectedNode.provenance}
                </span>
              </div>
              <p className="text-xs text-text-03 truncate max-w-2xl">
                {selectedNode.description}
              </p>
            </div>
          </div>

          {selectedNode.href && (
            <Link
              href={selectedNode.href as Route}
              className="inline-flex items-center gap-1 rounded-full bg-[#141414] dark:bg-[#343CED] text-white px-3 py-1 text-xs font-semibold hover:opacity-90 transition-opacity shrink-0"
            >
              <span>Inspect</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
