"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bell,
  Bot,
  CheckCircle2,
  Clock,
  Code2,
  GitBranch,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Wrench,
  X,
} from "lucide-react";
import {
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  WorkflowNodeType,
} from "@/lib/agents/workflowTypes";
import { cn } from "@opal/utils";

interface PaletteItem {
  type: WorkflowNodeType;
  label: string;
  subtitle: string;
  group: "AI" | "Logic" | "Data & actions" | "Output";
  defaultConfig: Record<string, any>;
}

const PALETTE_ITEMS: PaletteItem[] = [
  {
    type: "agent_step",
    label: "Agent step",
    subtitle: "Agent step",
    group: "AI",
    defaultConfig: { instructions: "" },
  },
  {
    type: "classify",
    label: "Classify",
    subtitle: "Classify",
    group: "AI",
    defaultConfig: {
      instructions: "Classify the input into one of the categories.",
      categories: ["High Priority", "Standard"],
    },
  },
  {
    type: "condition",
    label: "Condition",
    subtitle: "Condition",
    group: "Logic",
    defaultConfig: { expression: "" },
  },
  {
    type: "check",
    label: "Check",
    subtitle: "Check",
    group: "Logic",
    defaultConfig: { expression: "" },
  },
  {
    type: "review",
    label: "Review",
    subtitle: "Review before acting",
    group: "Logic",
    defaultConfig: {
      prompt: "Pause and ask the user to Accept, Revise, or Reject.",
    },
  },
  {
    type: "for_each",
    label: "For each item",
    subtitle: "For each item",
    group: "Logic",
    defaultConfig: { instructions: "Process each extracted item." },
  },
  {
    type: "wait",
    label: "Wait",
    subtitle: "Wait",
    group: "Logic",
    defaultConfig: { seconds: 5 },
  },
  {
    type: "action",
    label: "Action",
    subtitle: "Action",
    group: "Data & actions",
    defaultConfig: { instructions: "" },
  },
  {
    type: "search_knowledge",
    label: "Search knowledge",
    subtitle: "Search knowledge",
    group: "Data & actions",
    defaultConfig: { query: "" },
  },
  {
    type: "code",
    label: "Code",
    subtitle: "Code",
    group: "Data & actions",
    defaultConfig: { code: "" },
  },
  {
    type: "notify",
    label: "Notify",
    subtitle: "Notify",
    group: "Output",
    defaultConfig: { message: "{{workflow_name}} finished" },
  },
];

const PALETTE_GROUPS: PaletteItem["group"][] = [
  "AI",
  "Logic",
  "Data & actions",
  "Output",
];

function NodeIcon({
  type,
  className,
}: {
  type: WorkflowNodeType;
  className?: string;
}) {
  switch (type) {
    case "start":
      return <Play className={className} />;
    case "agent_step":
      return <Sparkles className={className} />;
    case "classify":
      return <Bot className={className} />;
    case "condition":
    case "check":
      return <GitBranch className={className} />;
    case "review":
      return <ShieldCheck className={className} />;
    case "for_each":
      return <Repeat className={className} />;
    case "wait":
      return <Clock className={className} />;
    case "action":
      return <Wrench className={className} />;
    case "search_knowledge":
      return <Search className={className} />;
    case "code":
      return <Code2 className={className} />;
    case "notify":
      return <Bell className={className} />;
    default:
      return <CheckCircle2 className={className} />;
  }
}

export function getNodeProblems(node: WorkflowNode): string[] {
  const problems: string[] = [];
  const cfg = node.config || {};
  if (node.type === "agent_step" || node.type === "action") {
    if (!String(cfg.instructions || "").trim()) {
      problems.push("Write the instructions for this step");
    }
  } else if (node.type === "condition" || node.type === "check") {
    if (!String(cfg.expression || "").trim()) {
      problems.push("Specify the condition to evaluate");
    }
  } else if (node.type === "search_knowledge") {
    if (!String(cfg.query || "").trim()) {
      problems.push("Provide a search query or topic");
    }
  } else if (node.type === "notify") {
    if (!String(cfg.message || "").trim()) {
      problems.push("Set a notification message");
    }
  }
  return problems;
}

export function validateWorkflowGraph(graph: WorkflowGraph): {
  totalProblems: number;
  byNodeId: Record<string, string[]>;
} {
  const byNodeId: Record<string, string[]> = {};
  let totalProblems = 0;
  for (const node of graph.nodes) {
    const probs = getNodeProblems(node);
    if (probs.length > 0) {
      byNodeId[node.id] = probs;
      totalProblems += probs.length;
    }
  }
  return { totalProblems, byNodeId };
}

function getOutputHandles(type: WorkflowNodeType): { id: string; label: string }[] {
  if (type === "start") return [{ id: "out", label: "" }];
  if (type === "condition" || type === "check") {
    return [
      { id: "yes", label: "Yes" },
      { id: "no", label: "No" },
    ];
  }
  if (type === "review") {
    return [
      { id: "approve", label: "Approve" },
      { id: "revise", label: "Revise" },
    ];
  }
  if (type === "notify") return [];
  return [{ id: "then", label: "Then" }];
}

function getNodeDimensions(node: WorkflowNode) {
  if (node.type === "start") {
    return { width: 98, height: 42 };
  }
  return { width: 224, height: 112 };
}

function tidyLayout(graph: WorkflowGraph): WorkflowGraph {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of graph.nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of graph.edges) {
    if (adj.has(e.source) && inDegree.has(e.target)) {
      adj.get(e.source)!.push(e.target);
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    }
  }

  const level = new Map<string, number>();
  const queue: string[] = [];
  for (const n of graph.nodes) {
    if ((inDegree.get(n.id) ?? 0) === 0 || n.type === "start") {
      level.set(n.id, 0);
      queue.push(n.id);
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curLvl = level.get(cur) ?? 0;
    for (const nxt of adj.get(cur) ?? []) {
      const nextLvl = Math.max(level.get(nxt) ?? 0, curLvl + 1);
      level.set(nxt, nextLvl);
      if (!queue.includes(nxt)) {
        queue.push(nxt);
      }
    }
  }

  const columns = new Map<number, WorkflowNode[]>();
  for (const n of graph.nodes) {
    const lvl = level.get(n.id) ?? 1;
    if (!columns.has(lvl)) columns.set(lvl, []);
    columns.get(lvl)!.push(n);
  }

  const positioned: WorkflowNode[] = [];
  const sortedLevels = Array.from(columns.keys()).sort((a, b) => a - b);
  for (const lvl of sortedLevels) {
    const colNodes = columns.get(lvl)!;
    const x = 80 + lvl * 270;
    const totalHeight = colNodes.length * 140;
    const startY = Math.max(50, 200 - totalHeight / 2);
    colNodes.forEach((n, idx) => {
      positioned.push({
        ...n,
        x,
        y: Math.round(startY + idx * 140 + (n.type === "start" ? 34 : 0)),
      });
    });
  }
  return { ...graph, nodes: positioned };
}

export default function WorkflowCanvas({
  graph,
  onChange,
}: {
  graph: WorkflowGraph;
  onChange: (next: WorkflowGraph) => void;
}) {
  const [history, setHistory] = useState<WorkflowGraph[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggingNode, setDraggingNode] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [panning, setPanning] = useState<{
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);
  const [connecting, setConnecting] = useState<{
    sourceId: string;
    sourceHandle: string;
    startX: number;
    startY: number;
    mouseX: number;
    mouseY: number;
  } | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);

  const commitGraph = useCallback(
    (next: WorkflowGraph, recordHistory = true) => {
      if (recordHistory) {
        setHistory((prev) => [...prev.slice(-19), graph]);
      }
      onChange(next);
    },
    [graph, onChange]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1]!;
      onChange(last);
      return prev.slice(0, -1);
    });
  }, [onChange]);

  const handleTidyUp = useCallback(() => {
    commitGraph(tidyLayout(graph));
  }, [commitGraph, graph]);

  const addNodeFromPalette = useCallback(
    (item: PaletteItem, dropPos?: { x: number; y: number }) => {
      const id = `${item.type}_${Date.now().toString(36)}`;
      const nonStart = graph.nodes.filter((n) => n.type !== "start");
      const lastNode = nonStart[nonStart.length - 1];
      const defaultX = lastNode ? lastNode.x + 260 : 320;
      const defaultY = lastNode ? lastNode.y : 120;

      const newNode: WorkflowNode = {
        id,
        type: item.type,
        title: item.label,
        subtitle: item.subtitle,
        x: Math.round(dropPos?.x ?? defaultX),
        y: Math.round(dropPos?.y ?? defaultY),
        config: { ...item.defaultConfig },
      };

      const nextEdges = [...graph.edges];
      if (!dropPos && lastNode && lastNode.type !== "notify") {
        const handles = getOutputHandles(lastNode.type);
        const firstHandle = handles[0]?.id ?? "then";
        nextEdges.push({
          id: `e_${Date.now().toString(36)}`,
          source: lastNode.id,
          target: id,
          sourceHandle: firstHandle,
        });
      }

      commitGraph({
        nodes: [...graph.nodes, newNode],
        edges: nextEdges,
      });
      setSelectedNodeId(id);
      setSelectedEdgeId(null);
    },
    [commitGraph, graph]
  );

  const deleteSelected = useCallback(() => {
    if (selectedEdgeId) {
      commitGraph({
        ...graph,
        edges: graph.edges.filter((e) => e.id !== selectedEdgeId),
      });
      setSelectedEdgeId(null);
      return;
    }
    if (selectedNodeId && selectedNodeId !== "start") {
      const targetNode = graph.nodes.find((n) => n.id === selectedNodeId);
      if (targetNode?.type === "start") return;
      commitGraph({
        nodes: graph.nodes.filter((n) => n.id !== selectedNodeId),
        edges: graph.edges.filter(
          (e) => e.source !== selectedNodeId && e.target !== selectedNodeId
        ),
      });
      setSelectedNodeId(null);
    }
  }, [commitGraph, graph, selectedEdgeId, selectedNodeId]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        deleteSelected();
      }
    },
    [deleteSelected]
  );

  const validation = useMemo(() => validateWorkflowGraph(graph), [graph]);
  const selectedNode = useMemo(
    () => graph.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [graph.nodes, selectedNodeId]
  );

  const toCanvasCoords = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: clientX - rect.left - pan.x,
        y: clientY - rect.top - pan.y,
      };
    },
    [pan.x, pan.y]
  );

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === canvasRef.current) {
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setPanning({
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      });
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingNode) {
      const pos = toCanvasCoords(e.clientX, e.clientY);
      const nextNodes = graph.nodes.map((n) =>
        n.id === draggingNode.id
          ? {
              ...n,
              x: Math.round(pos.x - draggingNode.offsetX),
              y: Math.round(pos.y - draggingNode.offsetY),
            }
          : n
      );
      onChange({ ...graph, nodes: nextNodes });
      return;
    }
    if (connecting) {
      const pos = toCanvasCoords(e.clientX, e.clientY);
      setConnecting((prev) =>
        prev ? { ...prev, mouseX: pos.x, mouseY: pos.y } : null
      );
      return;
    }
    if (panning) {
      setPan({
        x: panning.origPanX + (e.clientX - panning.startX),
        y: panning.origPanY + (e.clientY - panning.startY),
      });
    }
  };

  const handleCanvasMouseUp = () => {
    if (draggingNode) {
      setDraggingNode(null);
    }
    if (panning) {
      setPanning(null);
    }
    if (connecting) {
      setConnecting(null);
    }
  };

  const completeConnection = (targetNodeId: string) => {
    if (!connecting || connecting.sourceId === targetNodeId) {
      setConnecting(null);
      return;
    }
    const alreadyExists = graph.edges.some(
      (e) =>
        e.source === connecting.sourceId &&
        e.target === targetNodeId &&
        (e.sourceHandle || "then") === connecting.sourceHandle
    );
    if (!alreadyExists) {
      const filteredEdges = graph.edges.filter(
        (e) =>
          !(
            e.source === connecting.sourceId &&
            (e.sourceHandle || "then") === connecting.sourceHandle
          )
      );
      commitGraph({
        ...graph,
        edges: [
          ...filteredEdges,
          {
            id: `e_${Date.now().toString(36)}`,
            source: connecting.sourceId,
            target: targetNodeId,
            sourceHandle: connecting.sourceHandle,
          },
        ],
      });
    }
    setConnecting(null);
  };

  const getPortCoords = (
    node: WorkflowNode,
    side: "in" | "out",
    handleId?: string
  ) => {
    const dims = getNodeDimensions(node);
    if (side === "in") {
      return { x: node.x, y: node.y + dims.height / 2 };
    }
    const handles = getOutputHandles(node.type);
    const idx = Math.max(
      0,
      handles.findIndex((h) => h.id === handleId)
    );
    if (handles.length <= 1) {
      return {
        x: node.x + dims.width,
        y: node.y + (node.type === "start" ? dims.height / 2 : dims.height - 20),
      };
    }
    const spacing = dims.height / (handles.length + 1);
    return {
      x: node.x + dims.width,
      y: node.y + spacing * (idx + 1),
    };
  };

  const updateSelectedNode = (patch: Partial<WorkflowNode>) => {
    if (!selectedNode) return;
    onChange({
      ...graph,
      nodes: graph.nodes.map((n) =>
        n.id === selectedNode.id ? { ...n, ...patch } : n
      ),
    });
  };

  const containerClasses = fullscreen
    ? "fixed inset-0 z-50 bg-[#FAFAFA] dark:bg-[#0B0D14] flex flex-col"
    : "relative w-full h-[500px] rounded-16 border border-border-01 bg-[#FAFAFA] dark:bg-[#0B0D14] overflow-hidden";

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={cn(containerClasses, "outline-none select-none")}
    >
      {/* Dotted Canvas Surface */}
      <div
        ref={canvasRef}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const type = e.dataTransfer.getData("application/x-workflow-node");
          const item = PALETTE_ITEMS.find((p) => p.type === type);
          if (item) {
            const coords = toCanvasCoords(e.clientX, e.clientY);
            addNodeFromPalette(item, { x: coords.x - 100, y: coords.y - 40 });
          }
        }}
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(148,163,184,0.35) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
        className="relative w-full h-full cursor-grab active:cursor-grabbing overflow-hidden"
      >
        {/* Transformed Graph Layer */}
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px)`,
          }}
          className="absolute inset-0 pointer-events-none"
        >
          {/* SVG Edges Layer */}
          <svg className="overflow-visible w-full h-full pointer-events-auto">
            <defs>
              <marker
                id="wf-arrow"
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="4"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill="#64748B" />
              </marker>
            </defs>
            {graph.edges.map((edge) => {
              const src = graph.nodes.find((n) => n.id === edge.source);
              const tgt = graph.nodes.find((n) => n.id === edge.target);
              if (!src || !tgt) return null;
              const p1 = getPortCoords(src, "out", edge.sourceHandle);
              const p2 = getPortCoords(tgt, "in");
              const dx = Math.max(48, Math.abs(p2.x - p1.x) * 0.5);
              const d = `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`;
              const isSelected = selectedEdgeId === edge.id;
              return (
                <g
                  key={edge.id}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setSelectedEdgeId(edge.id);
                    setSelectedNodeId(null);
                  }}
                  className="cursor-pointer"
                >
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={isSelected ? "#2563EB" : "#94A3B8"}
                    strokeWidth={isSelected ? 2.5 : 1.75}
                    markerEnd="url(#wf-arrow)"
                  />
                </g>
              );
            })}

            {connecting && (
              <path
                d={`M ${connecting.startX} ${connecting.startY} C ${connecting.startX + 60} ${connecting.startY}, ${connecting.mouseX - 60} ${connecting.mouseY}, ${connecting.mouseX} ${connecting.mouseY}`}
                fill="none"
                stroke="#2563EB"
                strokeWidth={2}
                strokeDasharray="4 4"
              />
            )}
          </svg>

          {/* Nodes Layer */}
          {graph.nodes.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const nodeProblems = validation.byNodeId[node.id] ?? [];
            const hasProblems = nodeProblems.length > 0;
            const dims = getNodeDimensions(node);

            if (node.type === "start") {
              return (
                <div
                  key={node.id}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: dims.width,
                    height: dims.height,
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    const pos = toCanvasCoords(e.clientX, e.clientY);
                    setDraggingNode({
                      id: node.id,
                      offsetX: pos.x - node.x,
                      offsetY: pos.y - node.y,
                    });
                    setSelectedNodeId(node.id);
                    setSelectedEdgeId(null);
                  }}
                  className={cn(
                    "pointer-events-auto absolute rounded-full border bg-white dark:bg-[#161925] shadow-xs flex items-center justify-center gap-2 px-3 text-xs font-semibold text-text-05 cursor-move transition-shadow",
                    isSelected
                      ? "border-[#2563EB] ring-2 ring-[#2563EB]/20"
                      : "border-border-01"
                  )}
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-border-01 bg-background-tint-01">
                    <Play className="h-2.5 w-2.5 fill-current text-text-04" />
                  </span>
                  <span>Start</span>
                  <button
                    type="button"
                    title="Drag to connect"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const pt = getPortCoords(node, "out", "out");
                      setConnecting({
                        sourceId: node.id,
                        sourceHandle: "out",
                        startX: pt.x,
                        startY: pt.y,
                        mouseX: pt.x,
                        mouseY: pt.y,
                      });
                    }}
                    className="absolute -right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full bg-[#475569] border-2 border-white dark:border-[#161925] hover:bg-[#2563EB] cursor-crosshair"
                  />
                </div>
              );
            }

            const handles = getOutputHandles(node.type);
            const previewText =
              node.type === "notify"
                ? node.config?.message || "{{workflow_name}} finished"
                : node.type === "condition" || node.type === "check"
                  ? node.config?.expression || "No condition set yet"
                  : node.type === "search_knowledge"
                    ? node.config?.query || "No query set yet"
                    : node.type === "wait"
                      ? `Wait ${node.config?.seconds ?? 5}s`
                      : node.config?.instructions || "No instructions yet";

            return (
              <div
                key={node.id}
                style={{
                  left: node.x,
                  top: node.y,
                  width: dims.width,
                  minHeight: dims.height,
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  const pos = toCanvasCoords(e.clientX, e.clientY);
                  setDraggingNode({
                    id: node.id,
                    offsetX: pos.x - node.x,
                    offsetY: pos.y - node.y,
                  });
                  setSelectedNodeId(node.id);
                  setSelectedEdgeId(null);
                }}
                onMouseUp={(e) => {
                  if (connecting) {
                    e.stopPropagation();
                    completeConnection(node.id);
                  }
                }}
                className={cn(
                  "pointer-events-auto absolute rounded-12 border bg-white dark:bg-[#161925] shadow-sm px-3.5 py-2.5 cursor-move transition-all flex flex-col justify-between gap-2",
                  isSelected
                    ? "border-[#2563EB] ring-2 ring-[#2563EB]/20"
                    : hasProblems
                      ? "border-[#F87171] bg-[#FFFDFD] dark:bg-[#26161A]"
                      : "border-border-01 hover:border-text-03/50"
                )}
              >
                {/* Input Port Dot */}
                <div
                  onMouseUp={(e) => {
                    if (connecting) {
                      e.stopPropagation();
                      completeConnection(node.id);
                    }
                  }}
                  className={cn(
                    "absolute -left-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-white dark:border-[#161925] transition-colors",
                    connecting
                      ? "bg-[#2563EB] scale-125"
                      : "bg-[#64748B]"
                  )}
                />

                {/* Card Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <NodeIcon
                      type={node.type}
                      className="h-4 w-4 shrink-0 mt-0.5 text-text-04"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-text-05 truncate">
                        {node.title}
                      </p>
                      <p className="text-[11px] text-text-03 truncate">
                        {node.subtitle || node.type}
                      </p>
                    </div>
                  </div>
                  {hasProblems && (
                    <span
                      title={nodeProblems[0]}
                      className="text-[#DC2626] shrink-0"
                    >
                      <AlertCircle className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                {/* Body Preview */}
                <div className="text-[11px] text-text-04 leading-snug line-clamp-2">
                  {previewText}
                </div>

                {/* Footer / Output Handles */}
                <div className="flex items-center justify-between pt-1 border-t border-border-01/60 text-[10px] font-medium text-text-03">
                  <span>
                    {node.type === "notify"
                      ? "Ends the run"
                      : hasProblems
                        ? nodeProblems[0]
                        : "Click to configure"}
                  </span>
                  {handles.length === 1 && (
                    <span className="text-text-04 mr-1">
                      {handles[0]!.label}
                    </span>
                  )}
                </div>

                {/* Output Port Dots */}
                {handles.map((h, idx) => {
                  const spacing = dims.height / (handles.length + 1);
                  const topPx =
                    handles.length === 1
                      ? dims.height - 20
                      : spacing * (idx + 1);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      title={`Drag from ${h.label} to connect`}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const pt = getPortCoords(node, "out", h.id);
                        setConnecting({
                          sourceId: node.id,
                          sourceHandle: h.id,
                          startX: pt.x,
                          startY: pt.y,
                          mouseX: pt.x,
                          mouseY: pt.y,
                        });
                      }}
                      style={{ top: `${topPx}px` }}
                      className="absolute -right-1.5 -translate-y-1/2 h-3 w-3 rounded-full bg-[#475569] border-2 border-white dark:border-[#161925] hover:bg-[#2563EB] cursor-crosshair flex items-center justify-center"
                    >
                      {handles.length > 1 && (
                        <span className="absolute right-4 text-[10px] font-medium text-text-03 whitespace-nowrap pointer-events-none">
                          {h.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Floating Left Nodes Palette (Images 5 & 6) */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute left-3 top-3 bottom-10 w-[188px] rounded-12 border border-border-01 bg-white/95 dark:bg-[#141722]/95 backdrop-blur-sm shadow-md flex flex-col overflow-hidden z-10"
        >
          <button
            type="button"
            onClick={() => setPaletteOpen((v) => !v)}
            className="flex items-center justify-between px-3 py-2.5 border-b border-border-01/70 text-left hover:bg-background-tint-01/50"
          >
            <div>
              <div className="text-xs font-semibold text-text-05">Nodes</div>
              <div className="text-[10px] text-text-03 leading-tight">
                Drag onto the canvas or click to add
              </div>
            </div>
          </button>

          {paletteOpen && (
            <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-2.5">
              {PALETTE_GROUPS.map((groupName) => (
                <div key={groupName} className="flex flex-col gap-1">
                  <span className="px-1 text-[10px] font-semibold text-text-03">
                    {groupName}
                  </span>
                  {PALETTE_ITEMS.filter((i) => i.group === groupName).map(
                    (item) => (
                      <button
                        key={item.type}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(
                            "application/x-workflow-node",
                            item.type
                          );
                        }}
                        onClick={() => addNodeFromPalette(item)}
                        className="flex items-center gap-1.5 rounded-08 border border-border-01 bg-background-neutral-00 hover:border-[#2563EB]/50 hover:bg-background-tint-01 px-2.5 py-1.5 text-left text-xs font-medium text-text-04 transition-colors"
                      >
                        <Plus className="h-3 w-3 text-text-03 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Right Canvas Controls: Undo / Tidy up / Fullscreen */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute right-3 top-3 z-10 inline-flex items-center rounded-full border border-border-01 bg-white/95 dark:bg-[#141722]/95 shadow-sm px-1.5 py-1 gap-1"
        >
          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleUndo}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-text-04 hover:bg-background-tint-01 disabled:opacity-40 transition-colors"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </button>
          <button
            type="button"
            onClick={handleTidyUp}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-text-04 hover:bg-background-tint-01 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tidy up
          </button>
          <button
            type="button"
            title={fullscreen ? "Exit fullscreen" : "Expand canvas"}
            onClick={() => setFullscreen((v) => !v)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-text-04 hover:bg-background-tint-01 transition-colors"
          >
            {fullscreen ? (
              <X className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Selected Node Configuration Drawer (Right Side) */}
        {selectedNode && selectedNode.type !== "start" && (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute right-3 top-14 w-72 rounded-12 border border-border-01 bg-white/95 dark:bg-[#141722]/95 backdrop-blur-sm shadow-lg p-3.5 z-20 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <NodeIcon
                  type={selectedNode.type}
                  className="h-4 w-4 text-[#2563EB]"
                />
                <span className="text-xs font-semibold text-text-05">
                  Configure {selectedNode.subtitle || selectedNode.type}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                className="text-text-03 hover:text-text-05"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-text-03">
                Step title
              </span>
              <input
                type="text"
                value={selectedNode.title}
                onChange={(e) =>
                  updateSelectedNode({ title: e.target.value })
                }
                className="rounded-08 border border-border-01 bg-background-neutral-00 px-2.5 py-1.5 text-xs text-text-05 outline-none focus:border-[#2563EB]"
              />
            </label>

            {(selectedNode.type === "agent_step" ||
              selectedNode.type === "action" ||
              selectedNode.type === "classify" ||
              selectedNode.type === "for_each") && (
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-text-03">
                  Instructions
                </span>
                <textarea
                  rows={4}
                  value={selectedNode.config?.instructions || ""}
                  placeholder="Write what this step should do. Variables: {{date}}, {{yesterday}}, {{user_name}}"
                  onChange={(e) =>
                    updateSelectedNode({
                      config: {
                        ...selectedNode.config,
                        instructions: e.target.value,
                      },
                    })
                  }
                  className="rounded-08 border border-border-01 bg-background-neutral-00 px-2.5 py-1.5 text-xs text-text-05 outline-none focus:border-[#2563EB]"
                />
              </label>
            )}

            {(selectedNode.type === "condition" ||
              selectedNode.type === "check") && (
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-text-03">
                  Condition / check expression
                </span>
                <textarea
                  rows={3}
                  value={selectedNode.config?.expression || ""}
                  placeholder="e.g. Any high-severity blockers found"
                  onChange={(e) =>
                    updateSelectedNode({
                      config: {
                        ...selectedNode.config,
                        expression: e.target.value,
                      },
                    })
                  }
                  className="rounded-08 border border-border-01 bg-background-neutral-00 px-2.5 py-1.5 text-xs text-text-05 outline-none focus:border-[#2563EB]"
                />
              </label>
            )}

            {selectedNode.type === "search_knowledge" && (
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-text-03">
                  Search query
                </span>
                <input
                  type="text"
                  value={selectedNode.config?.query || ""}
                  placeholder="e.g. Q4 board financial updates"
                  onChange={(e) =>
                    updateSelectedNode({
                      config: { ...selectedNode.config, query: e.target.value },
                    })
                  }
                  className="rounded-08 border border-border-01 bg-background-neutral-00 px-2.5 py-1.5 text-xs text-text-05 outline-none focus:border-[#2563EB]"
                />
              </label>
            )}

            {selectedNode.type === "review" && (
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-text-03">
                  Reviewer prompt
                </span>
                <textarea
                  rows={3}
                  value={selectedNode.config?.prompt || ""}
                  onChange={(e) =>
                    updateSelectedNode({
                      config: { ...selectedNode.config, prompt: e.target.value },
                    })
                  }
                  className="rounded-08 border border-border-01 bg-background-neutral-00 px-2.5 py-1.5 text-xs text-text-05 outline-none focus:border-[#2563EB]"
                />
              </label>
            )}

            {selectedNode.type === "wait" && (
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-text-03">
                  Delay (seconds)
                </span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={selectedNode.config?.seconds ?? 5}
                  onChange={(e) =>
                    updateSelectedNode({
                      config: {
                        ...selectedNode.config,
                        seconds: Number(e.target.value) || 1,
                      },
                    })
                  }
                  className="rounded-08 border border-border-01 bg-background-neutral-00 px-2.5 py-1.5 text-xs text-text-05 outline-none focus:border-[#2563EB]"
                />
              </label>
            )}

            {selectedNode.type === "code" && (
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-text-03">
                  Transform / Code prompt
                </span>
                <textarea
                  rows={4}
                  value={selectedNode.config?.code || ""}
                  placeholder="Describe data calculation or Python script logic..."
                  onChange={(e) =>
                    updateSelectedNode({
                      config: { ...selectedNode.config, code: e.target.value },
                    })
                  }
                  className="rounded-08 border border-border-01 bg-background-neutral-00 px-2.5 py-1.5 text-xs font-mono text-text-05 outline-none focus:border-[#2563EB]"
                />
              </label>
            )}

            {selectedNode.type === "notify" && (
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-text-03">
                  Notification message
                </span>
                <input
                  type="text"
                  value={selectedNode.config?.message || ""}
                  placeholder="{{workflow_name}} finished"
                  onChange={(e) =>
                    updateSelectedNode({
                      config: {
                        ...selectedNode.config,
                        message: e.target.value,
                      },
                    })
                  }
                  className="rounded-08 border border-border-01 bg-background-neutral-00 px-2.5 py-1.5 text-xs text-text-05 outline-none focus:border-[#2563EB]"
                />
              </label>
            )}

            <button
              type="button"
              onClick={deleteSelected}
              className="inline-flex items-center justify-center gap-1.5 rounded-08 border border-red-200 bg-red-50/70 hover:bg-red-100 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove step
            </button>
          </div>
        )}

        {/* Bottom-Right Minimap (Image 6) */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="hidden sm:block absolute right-3 bottom-8 w-36 h-20 rounded-08 border border-border-01 bg-white/90 dark:bg-[#141722]/90 shadow-xs overflow-hidden pointer-events-none"
        >
          <svg viewBox="0 0 1400 500" className="w-full h-full">
            {graph.nodes.map((n) => (
              <rect
                key={`mm-${n.id}`}
                x={Math.max(10, Math.min(1320, n.x))}
                y={Math.max(10, Math.min(440, n.y))}
                width={n.type === "start" ? 45 : 95}
                height={n.type === "start" ? 24 : 52}
                rx={6}
                fill={
                  selectedNodeId === n.id
                    ? "#2563EB"
                    : n.type === "start"
                      ? "#64748B"
                      : "#94A3B8"
                }
                opacity={0.75}
              />
            ))}
          </svg>
        </div>

        {/* Bottom Hint Bar (Image 6) */}
        <div className="absolute bottom-2 inset-x-0 text-center text-[11px] text-text-03 pointer-events-none">
          Drag from a dot to connect · click a step to edit · select and press
          Delete to remove
        </div>
      </div>
    </div>
  );
}
