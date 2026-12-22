"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Bot,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  GripVertical,
  LayoutGrid,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useSettings } from "@/lib/settings/hooks";
import { cn } from "@opal/utils";

interface AdminWidgetBlock {
  id: "models" | "connectors" | "agents" | "security";
  title: string;
  subtitle: string;
  href: string;
  statusText: string;
  iconBg: string;
  iconColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DEFAULT_ADMIN_BLOCKS: AdminWidgetBlock[] = [
  {
    id: "models",
    title: "Model Router & LLMs",
    subtitle: "Configure cloud & local inference providers",
    href: "/admin/configuration/language-models",
    statusText: "Inference",
    iconBg: "bg-[#E8F0FE] dark:bg-[#4285F4]/20",
    iconColor: "text-[#1A73E8] dark:text-[#93C5FD]",
    icon: Cpu,
  },
  {
    id: "connectors",
    title: "Connectors & Indexing",
    subtitle: "Manage sources, sync runs & document sets",
    href: "/admin/indexing/status",
    statusText: "Ingestion",
    iconBg: "bg-[#E6F4EA] dark:bg-[#34A853]/20",
    iconColor: "text-[#137333] dark:text-[#86EFAC]",
    icon: Database,
  },
  {
    id: "agents",
    title: "Agents & MCP Tools",
    subtitle: "Orchestrate assistants & external actions",
    href: "/admin/agents",
    statusText: "Automation",
    iconBg: "bg-[#F3E8FD] dark:bg-[#9B72CB]/20",
    iconColor: "text-[#8430CE] dark:text-[#D8B4FE]",
    icon: Bot,
  },
  {
    id: "security",
    title: "Trust, Users & PII",
    subtitle: "PII masking, access policies & token limits",
    href: "/admin/pii-masking",
    statusText: "Governance",
    iconBg: "bg-[#FCE8F3] dark:bg-[#EC4899]/20",
    iconColor: "text-[#BE185D] dark:text-[#F9A8D4]",
    icon: ShieldCheck,
  },
];

const QUICK_PILLS = [
  { label: "Language Models", href: "/admin/configuration/language-models" },
  { label: "Existing Connectors", href: "/admin/indexing/status" },
  { label: "Add Connector", href: "/admin/add-connector" },
  { label: "Agents", href: "/admin/agents" },
  { label: "Members & Groups", href: "/admin/groups" },
  { label: "Roles", href: "/admin/roles" },
  { label: "PII Masking", href: "/admin/pii-masking" },
];

const ADMIN_ORDER_KEY = "qcore_admin_blocks_order_v2";
const ADMIN_EXPANDED_KEY = "qcore_admin_hub_expanded_v2";

export default function AdminControlHub() {
  const pathname = usePathname();
  const settings = useSettings();
  const [blockOrder, setBlockOrder] = useState<string[]>(
    DEFAULT_ADMIN_BLOCKS.map((b) => b.id)
  );
  const [draggedId, setDraggedId] = useState<string | null>(null);
  // Default collapsed so every admin page opens cleanly above the fold
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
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
        const savedExpanded = window.localStorage.getItem(ADMIN_EXPANDED_KEY);
        if (savedExpanded === "true") setExpanded(true);
      } catch {
        // Ignore storage read issues
      }
    }, 0);
    return () => window.clearTimeout(timer);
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

  const toggleExpanded = () => {
    setExpanded((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ADMIN_EXPANDED_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const isCustomOrder =
    blockOrder.join(",") !== DEFAULT_ADMIN_BLOCKS.map((b) => b.id).join(",");

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 pt-3 pb-1 flex flex-col gap-2.5">
      {/* Sleek Single-Row Control Plane Bar */}
      <div className="rounded-2xl border border-white/60 dark:border-white/12 bg-white/65 dark:bg-[#111727]/68 backdrop-blur-xl px-3.5 py-2 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.7)] flex items-center justify-between gap-3">
        {/* Left Status Indicator */}
        <div className="hidden md:flex items-center gap-2 shrink-0 pr-2 border-r border-[#E2E8F0] dark:border-white/10">
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15" />
          <span className="text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap">
            {settings.vector_db_enabled === false
              ? "Lite Mode"
              : "Vector Mesh Active"}
          </span>
        </div>

        {/* Center Single-Line Horizontal Quick Nav Pills */}
        <nav
          aria-label="Quick admin shortcuts"
          className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5"
        >
          {QUICK_PILLS.map((pill) => {
            const active = pathname.startsWith(pill.href);
            return (
              <Link
                key={pill.href}
                href={pill.href as Route}
                className={cn(
                  "relative shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  active
                    ? "text-white"
                    : "text-[#475569] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/[0.06]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="admin-quick-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-[#4285F4] to-[#6366F1] shadow-xs"
                  />
                )}
                <span className="relative z-10">{pill.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Expand / Reset Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isCustomOrder && expanded && (
            <button
              type="button"
              onClick={() => saveOrder(DEFAULT_ADMIN_BLOCKS.map((b) => b.id))}
              title="Reset card order"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE3EE] dark:border-white/15 text-[#64748B] hover:text-[#4285F4] transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleExpanded}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
              expanded
                ? "bg-[#E8F0FE] dark:bg-[#4285F4]/20 border-[#4285F4]/40 text-[#1967D2] dark:text-[#93C5FD]"
                : "border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFD] dark:bg-white/[0.05] text-[#374151] dark:text-[#E5E7EB] hover:border-[#4285F4]/50"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Control Cards</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable 4-Card Admin Overview Drawer */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-0.5 pb-1">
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
                      "group relative rounded-2xl border bg-white/95 dark:bg-[#141A29]/90 p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_26px_-12px_rgba(66,133,244,0.28)] cursor-grab active:cursor-grabbing",
                      isActiveRoute
                        ? "border-[#4285F4] ring-2 ring-[#4285F4]/25"
                        : "border-[#DCE3EE]/90 dark:border-white/10 hover:border-[#4285F4]/50",
                      draggedId === block.id && "opacity-60 scale-[0.98]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <span
                        className={cn(
                          "inline-flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-105",
                          block.iconBg,
                          block.iconColor
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-[#F1F5F9] dark:bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-[#475569] dark:text-[#CBD5E1]">
                          {block.statusText}
                        </span>
                        <GripVertical
                          aria-label="Drag card to reorder"
                          className="h-3.5 w-3.5 text-[#94A3B8] opacity-40 group-hover:opacity-100 transition-opacity"
                        />
                      </div>
                    </div>

                    <Link href={block.href as Route} className="block">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[13px] font-semibold text-[#111827] dark:text-white group-hover:text-[#1A73E8] dark:group-hover:text-[#93C5FD] transition-colors">
                          {block.title}
                        </h3>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] group-hover:text-[#4285F4] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1 leading-snug">
                        {block.subtitle}
                      </p>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
