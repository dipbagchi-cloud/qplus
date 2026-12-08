"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { ArrowUpRight, Sparkles } from "lucide-react";
import {
  BRAIN_CATEGORY_META,
  BrainCategory,
  BrainEdge,
  BrainNode,
} from "./personaGraphBuilder";
import { cn } from "@opal/utils";

interface PositionedNode extends BrainNode {
  x: number;
  y: number;
}

const MINDMAP_CATEGORIES: BrainCategory[] = [
  "organisation",
  "topics",
  "projects",
  "preferences",
  "files",
];

/**
 * Interactive Persona Mind-Map displaying the signed-in user at the center
 * radiating to color-coded Organisation, Model/Agent, Project, Preference, and
 * File entity cards with click-to-inspect provenance.
 */
export default function PersonaMindMap({
  nodes,
  edges,
}: {
  nodes: BrainNode[];
  edges: BrainEdge[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const rootNode = useMemo(
    () => nodes.find((n) => n.isRoot) ?? nodes[0] ?? null,
    [nodes]
  );

  // Pick up to 14 key non-hub leaf/entity nodes distributed evenly around the root
  const { positioned, hiddenCount } = useMemo(() => {
    const candidates = nodes.filter((n) => !n.isRoot && !n.isHub);
    const chosen: BrainNode[] = [];
    // Interleave by category so all entity types are represented cleanly
    const byCat = new Map<BrainCategory, BrainNode[]>();
    for (const cat of MINDMAP_CATEGORIES) {
      byCat.set(
        cat,
        candidates.filter((c) => c.category === cat)
      );
    }
    let idx = 0;
    while (chosen.length < 14) {
      let added = false;
      for (const cat of MINDMAP_CATEGORIES) {
        const list = byCat.get(cat) ?? [];
        if (idx < list.length && chosen.length < 14) {
          chosen.push(list[idx]!);
          added = true;
        }
      }
      if (!added) break;
      idx++;
    }

    const cx = 440;
    const cy = 225;
    const rx = 310;
    const ry = 165;

    const placed: PositionedNode[] = chosen.map((node, i) => {
      const angle = (i / Math.max(chosen.length, 1)) * Math.PI * 2 - Math.PI / 2;
      return {
        ...node,
        x: Math.round(cx + Math.cos(angle) * rx),
        y: Math.round(cy + Math.sin(angle) * ry),
      };
    });

    return {
      positioned: placed,
      hiddenCount: Math.max(0, candidates.length - chosen.length),
    };
  }, [nodes]);

  const activeNode = useMemo(() => {
    const target = selectedId ?? hoveredId;
    if (!target) return null;
    return nodes.find((n) => n.id === target) ?? null;
  }, [nodes, selectedId, hoveredId]);

  const relatedEdges = useMemo(() => {
    if (!activeNode) return [];
    return edges.filter(
      (e) => e.source === activeNode.id || e.target === activeNode.id
    );
  }, [edges, activeNode]);

  if (!rootNode) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 text-xs text-text-03">
        <span>Select any node to inspect its source and relation</span>
        {hiddenCount > 0 && (
          <span className="rounded-full border border-[#E6E3DA] dark:border-border-01 bg-[#F5F3EC] dark:bg-background-tint-01 px-2.5 py-0.5 text-[11px] font-medium text-text-04">
            +{hiddenCount} more in My brain
          </span>
        )}
      </div>

      <div className="relative w-full overflow-x-auto rounded-16 border border-[#E6E3DA] dark:border-border-01 bg-[#FCFCFA] dark:bg-[#0E1018] p-3">
        <div className="relative mx-auto min-w-[760px] h-[450px]">
          {/* SVG Radial Spokes */}
          <svg
            viewBox="0 0 880 450"
            className="absolute inset-0 w-full h-full pointer-events-none"
            preserveAspectRatio="xMidYMid meet"
          >
            {positioned.map((node) => {
              const isHighlighted =
                selectedId === node.id || hoveredId === node.id;
              const catColor = BRAIN_CATEGORY_META[node.category].color;
              return (
                <line
                  key={`spoke-${node.id}`}
                  x1={440}
                  y1={225}
                  x2={node.x}
                  y2={node.y}
                  stroke={isHighlighted ? catColor : "#D8D4C9"}
                  strokeWidth={isHighlighted ? 2 : 1.1}
                  strokeOpacity={isHighlighted ? 0.9 : 0.7}
                  strokeDasharray={isHighlighted ? undefined : "3 3"}
                />
              );
            })}
          </svg>

          {/* Center User Pill */}
          <button
            type="button"
            onClick={() => setSelectedId(rootNode.id)}
            onMouseEnter={() => setHoveredId(rootNode.id)}
            onMouseLeave={() => setHoveredId(null)}
            style={{ left: "50%", top: "50%" }}
            className={cn(
              "absolute -translate-x-1/2 -translate-y-1/2 z-20 rounded-full bg-[#343CED] hover:bg-[#272EB8] text-white px-5 py-2.5 shadow-[0_12px_28px_-10px_rgba(52,60,237,0.65)] transition-all cursor-pointer flex flex-col items-center",
              selectedId === rootNode.id && "ring-4 ring-[#343CED]/25"
            )}
          >
            <span className="text-sm font-semibold tracking-tight whitespace-nowrap">
              {rootNode.label}
            </span>
            {rootNode.subtitle && (
              <span className="text-[10px] text-white/80 whitespace-nowrap">
                {rootNode.subtitle}
              </span>
            )}
          </button>

          {/* Radiating Entity Cards */}
          {positioned.map((node) => {
            const meta = BRAIN_CATEGORY_META[node.category];
            const isSelected = selectedId === node.id;
            const leftPct = (node.x / 880) * 100;
            const topPct = (node.y / 450) * 100;

            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedId(node.id)}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className={cn(
                  "absolute -translate-x-1/2 -translate-y-1/2 z-10 max-w-[168px] rounded-12 border bg-white/95 dark:bg-[#151824]/95 px-3 py-1.5 text-left shadow-xs transition-all hover:scale-[1.03] hover:shadow-md cursor-pointer",
                  meta.ringClass,
                  isSelected && "ring-2 ring-offset-1 ring-[#343CED] scale-[1.04]"
                )}
              >
                <span className="block text-[11px] font-semibold text-text-05 truncate">
                  {node.label}
                </span>
                {node.subtitle && (
                  <span className="block text-[10px] text-text-03 truncate">
                    {node.subtitle}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Legend + Active Node Provenance Inspector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-text-03">
          {MINDMAP_CATEGORIES.map((cat) => (
            <span key={cat} className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: BRAIN_CATEGORY_META[cat].color }}
              />
              <span>{BRAIN_CATEGORY_META[cat].label}</span>
            </span>
          ))}
        </div>
      </div>

      {activeNode && (
        <div className="rounded-16 border border-[#E6E3DA] dark:border-border-01 bg-[#F7F5EF] dark:bg-background-tint-01 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="mt-1 h-2.5 w-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: BRAIN_CATEGORY_META[activeNode.category].color,
              }}
            />
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-text-05">
                  {activeNode.label}
                </span>
                <span className="rounded-full border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 px-2 py-0.5 text-[10px] font-medium text-text-03">
                  {activeNode.provenance}
                </span>
              </div>
              <p className="text-xs text-text-03 truncate max-w-2xl">
                {activeNode.description}
              </p>
              {relatedEdges.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] text-text-03 mt-0.5">
                  <Sparkles className="h-3 w-3 text-[#343CED]" />
                  Connected via {relatedEdges.length} relation
                  {relatedEdges.length === 1 ? "" : "s"} (
                  {Array.from(new Set(relatedEdges.map((e) => e.relation)))
                    .slice(0, 3)
                    .join(", ")}
                  )
                </span>
              )}
            </div>
          </div>

          {activeNode.href && (
            <Link
              href={activeNode.href as Route}
              className="inline-flex items-center gap-1 rounded-full bg-[#141414] dark:bg-[#343CED] text-white px-3 py-1 text-xs font-semibold hover:opacity-90 transition-opacity shrink-0"
            >
              <span>Open Source</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
