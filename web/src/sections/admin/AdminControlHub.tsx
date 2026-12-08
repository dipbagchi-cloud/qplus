"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  GripVertical,
  Network,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { VectorAdminControlPlane } from "@/components/InnerPageVectors";
import { useSettings } from "@/lib/settings/hooks";
import { cn } from "@opal/utils";

interface AdminWidgetBlock {
  id: "models" | "connectors" | "agents" | "security";
  title: string;
  subtitle: string;
  href: string;
  metric: string;
  badge: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DEFAULT_ADMIN_BLOCKS: AdminWidgetBlock[] = [
  {
    id: "models",
    title: "Model Router & LLMs",
    subtitle: "Configure frontier & fast-tier auto-routing",
    href: "/admin/configuration/language-models",
    metric: "Multi-LLM",
    badge: "Inference",
    accent: "from-[#343CED]/15 to-[#6366F1]/5 border-[#343CED]/30",
    icon: Cpu,
  },
  {
    id: "connectors",
    title: "Connectors & Indexing",
    subtitle: "Monitor sync queues & document sets",
    href: "/admin/indexing/status",
    metric: "Live Sync",
    badge: "Ingestion",
    accent: "from-[#0B875B]/15 to-[#D8FD49]/10 border-[#0B875B]/30",
    icon: Database,
  },
  {
    id: "agents",
    title: "Agents & MCP Actions",
    subtitle: "Orchestrate tools & custom assistants",
    href: "/admin/agents",
    metric: "Studio",
    badge: "Automation",
    accent: "from-[#6366F1]/15 to-[#38BDF8]/10 border-[#6366F1]/30",
    icon: Bot,
  },
  {
    id: "security",
    title: "Users & Token Limits",
    subtitle: "Manage roles, quotas & guardrails",
    href: "/admin/users",
    metric: "RBAC On",
    badge: "Governance",
    accent: "from-[#F59E0B]/15 to-[#D8FD49]/10 border-[#F59E0B]/30",
    icon: ShieldCheck,
  },
];

const QUICK_PILLS = [
  { label: "Language Models", href: "/admin/configuration/language-models" },
  { label: "Workflows", href: "/admin/workflows" },
  { label: "Existing Connectors", href: "/admin/indexing/status" },
  { label: "Document Sets", href: "/admin/documents/sets" },
  { label: "Index Migration", href: "/admin/configuration/index-migration" },
  { label: "Agents", href: "/admin/agents" },
  { label: "MCP Actions", href: "/admin/actions/mcp" },
  { label: "Users", href: "/admin/users" },
];

const ADMIN_ORDER_KEY = "qplus_admin_blocks_order";
const ADMIN_COLLAPSED_KEY = "qplus_admin_hub_collapsed";

function resolveDomain(
  pathname: string
): "models" | "connectors" | "users" | "agents" | "telemetry" {
  if (
    pathname.includes("language-models") ||
    pathname.includes("web-search") ||
    pathname.includes("image-generation") ||
    pathname.includes("configuration")
  ) {
    return "models";
  }
  if (
    pathname.includes("indexing") ||
    pathname.includes("connector") ||
    pathname.includes("documents") ||
    pathname.includes("/kg")
  ) {
    return "connectors";
  }
  if (pathname.includes("agents") || pathname.includes("actions") || pathname.includes("bots")) {
    return "agents";
  }
  if (pathname.includes("token-rate-limits") || pathname.includes("billing") || pathname.includes("usage")) {
    return "telemetry";
  }
  return "users";
}

export default function AdminControlHub() {
  const pathname = usePathname();
  const settings = useSettings();
  const [blockOrder, setBlockOrder] = useState<string[]>(
    DEFAULT_ADMIN_BLOCKS.map((b) => b.id)
  );
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const savedOrder = window.localStorage.getItem(ADMIN_ORDER_KEY);
      if (savedOrder) {
        const parsed = JSON.parse(savedOrder) as string[];
        if (
          Array.isArray(parsed) &&
          parsed.length === DEFAULT_ADMIN_BLOCKS.length
        ) {
          setBlockOrder(parsed);
        }
      }
      const savedCollapsed = window.localStorage.getItem(ADMIN_COLLAPSED_KEY);
      if (savedCollapsed === "true") setCollapsed(true);
    } catch {
      // Ignore storage read issues
    }
  }, []);

  const orderedBlocks = blockOrder
    .map((id) => DEFAULT_ADMIN_BLOCKS.find((b) => b.id === id))
    .filter((b): b is AdminWidgetBlock => Boolean(b));

  const saveOrder = (next: string[]) => {
    setBlockOrder(next);
    try {
      window.localStorage.setItem(ADMIN_ORDER_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const next = [...blockOrder];
    const fromIdx = next.indexOf(draggedId);
    const toIdx = next.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    next.splice(fromIdx, 1);
    next.splice(toIdx, 0, draggedId);
    saveOrder(next);
    setDraggedId(null);
  };

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ADMIN_COLLAPSED_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const domain = resolveDomain(pathname);
  const isCustomOrder =
    blockOrder.join(",") !== DEFAULT_ADMIN_BLOCKS.map((b) => b.id).join(",");

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-1 flex flex-col gap-3">
      {/* Redesigned Admin Control Plane Hero Banner + Dynamic Vector Art */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-20 border border-border-01/90 bg-background-neutral-00/82 backdrop-blur-xl px-5 py-4 shadow-[0_14px_38px_-16px_rgba(10,10,10,0.16)] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141414] dark:bg-[#343CED] text-[#FAF9F6] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
              <Sparkles className="h-3 w-3 text-[#8B94FF] dark:text-white" />
              {settings.appName} Control Plane
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-background-tint-01 border border-border-01 px-2.5 py-0.5 text-[11px] font-medium text-text-03">
              <Network className="h-3 w-3 text-[#343CED]" />
              {settings.vector_db_enabled === false
                ? "Lite Inference Mode"
                : "Vector Knowledge Mesh Active"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {QUICK_PILLS.map((pill) => {
              const active = pathname.startsWith(pill.href);
              return (
                <Link
                  key={pill.href}
                  href={pill.href as never}
                  className={cn(
                    "relative rounded-full px-3 py-1 text-xs font-semibold transition-all",
                    active
                      ? "text-white shadow-xs"
                      : "text-text-03 bg-background-tint-01/80 hover:bg-background-tint-02 hover:text-text-05 border border-border-01"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-quick-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#343CED]"
                    />
                  )}
                  <span className="relative z-10">{pill.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
          <div className="hidden sm:block">
            <VectorAdminControlPlane domain={domain} className="h-24 w-48" />
          </div>
          <div className="flex flex-col gap-1.5 items-end">
            <button
              type="button"
              onClick={toggleCollapsed}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-01 bg-background-tint-01 hover:bg-background-tint-02 px-3 py-1.5 text-xs font-semibold text-text-04 cursor-pointer transition-colors"
            >
              <span>{collapsed ? "Show Blocks" : "Hide Blocks"}</span>
              {collapsed ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
            </button>
            {isCustomOrder && !collapsed && (
              <button
                type="button"
                onClick={() =>
                  saveOrder(DEFAULT_ADMIN_BLOCKS.map((b) => b.id))
                }
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#343CED] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Block Order</span>
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Drag-and-Drop Reorderable Admin Telemetry & Shortcut Blocks */}
      {!collapsed && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-03">
              Drag &amp; Drop Admin Blocks to Customize Your Control Surface
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {orderedBlocks.map((block) => {
              const Icon = block.icon;
              const isActiveRoute = pathname.startsWith(block.href);
              return (
                <motion.div
                  key={block.id}
                  layout
                  transition={{ type: "spring", stiffness: 360, damping: 28 }}
                  draggable
                  onDragStart={() => setDraggedId(block.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOn(block.id)}
                  onDragEnd={() => setDraggedId(null)}
                  className={cn(
                    "group relative rounded-16 border bg-gradient-to-br backdrop-blur-xl p-3.5 cursor-grab active:cursor-grabbing transition-shadow hover:shadow-md",
                    block.accent,
                    isActiveRoute && "ring-2 ring-[#343CED]",
                    draggedId === block.id && "opacity-60 scale-[0.98]"
                  )}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-12 bg-background-neutral-00/90 border border-border-01 text-[#343CED] shadow-2xs">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full border border-[#E6E3DA] dark:border-white/10 bg-[#FAF9F6] dark:bg-white/10 text-[#343CED] dark:text-[#8B94FF] px-2 py-0.5 text-[10px] font-semibold font-mono">
                        {block.metric}
                      </span>
                      <GripVertical
                        aria-label="Drag block"
                        className="h-3.5 w-3.5 text-text-03 opacity-60 group-hover:opacity-100"
                      />
                    </div>
                  </div>
                  <Link href={block.href as never} className="block">
                    <h3 className="text-xs font-bold text-text-05 group-hover:text-[#343CED] transition-colors">
                      {block.title}
                    </h3>
                    <p className="text-[11px] text-text-03 mt-0.5 line-clamp-1">
                      {block.subtitle}
                    </p>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
