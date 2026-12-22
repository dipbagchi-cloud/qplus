"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { motion, Reorder } from "motion/react";
import {
  Activity,
  AudioWaveform,
  BookOpen,
  Cable,
  ChevronRight,
  FileText,
  GitBranch,
  GripVertical,
  LayoutDashboard,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@opal/utils";

export interface NotebookStudioRailProps {
  connectedSourcesCount: number;
  attachedFilesCount: number;
  sessionsCount: number;
  agentsCount: number;
  onSelectStudioPrompt: (prompt: string) => void;
  onClose?: () => void;
}

const STUDIO_MODULES = [
  {
    id: "audio-brief",
    title: "Audio Briefing Script",
    subtitle: "Crisp conversational executive synthesis",
    icon: AudioWaveform,
    accent: "bg-[#E8F0FE] text-[#1A73E8] dark:bg-[#4285F4]/20 dark:text-[#93C5FD]",
    prompt:
      "Generate a crisp conversational executive briefing script summarizing the key insights, tensions, and decisions from our sources about ",
  },
  {
    id: "mind-map",
    title: "Knowledge Graph Map",
    subtitle: "Entities, owners & dependency trace",
    icon: GitBranch,
    accent: "bg-[#F3E8FD] text-[#8430CE] dark:bg-[#9B72CB]/20 dark:text-[#D8B4FE]",
    prompt:
      "Map out the connected projects, people, tickets, and dependencies across our workspace sources for ",
  },
  {
    id: "study-guide",
    title: "Deep Research Brief",
    subtitle: "Structured citations & takeaways",
    icon: FileText,
    accent: "bg-[#E6F4EA] text-[#137333] dark:bg-[#34A853]/20 dark:text-[#86EFAC]",
    prompt:
      "Produce a structured research report with inline source citations and verified recommendations covering ",
  },
  {
    id: "exec-dashboard",
    title: "Interactive Dashboard",
    subtitle: "HTML/Excel executive visuals & KPIs",
    icon: LayoutDashboard,
    accent: "bg-[#FCE8F3] text-[#BE185D] dark:bg-[#EC4899]/20 dark:text-[#F9A8D4]",
    prompt:
      "Build an interactive HTML analytics dashboard and downloadable Excel summary from our workspace data covering ",
  },
];

export default function NotebookStudioRail({
  connectedSourcesCount,
  attachedFilesCount,
  sessionsCount,
  agentsCount,
  onSelectStudioPrompt,
  onClose,
}: NotebookStudioRailProps) {
  const [modules, setModules] = useState(STUDIO_MODULES);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("qcore_studio_modules_order");
      if (saved) {
        const ids = JSON.parse(saved) as string[];
        const sorted = ids
          .map((id) => STUDIO_MODULES.find((m) => m.id === id))
          .filter((m): m is (typeof STUDIO_MODULES)[number] => Boolean(m));
        if (sorted.length === STUDIO_MODULES.length) {
          window.setTimeout(() => setModules(sorted), 0);
        }
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  useEffect(() => {
    if (!onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleReorder = (next: typeof STUDIO_MODULES) => {
    setModules(next);
    try {
      window.localStorage.setItem(
        "qcore_studio_modules_order",
        JSON.stringify(next.map((m) => m.id))
      );
    } catch {
      // Ignore
    }
  };

  const totalSources = connectedSourcesCount + attachedFilesCount;

  return (
    <motion.aside
      aria-label="Studio Quick Actions Drawer"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ type: "spring", stiffness: 360, damping: 32 }}
      className="h-full w-full flex flex-col gap-3.5 p-4 overflow-y-auto rounded-2xl bg-white/95 dark:bg-[#121827]/95 backdrop-blur-2xl border border-[#DCE3EE]/90 dark:border-white/15 shadow-[0_24px_60px_-16px_rgba(15,23,42,0.28)]"
    >
      {/* Clean Header */}
      <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#E5E7EB]/80 dark:border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#4285F4] via-[#9B72CB] to-[#EC4899] text-white shadow-xs">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="flex flex-col">
            <span className="text-xs font-bold text-[#111827] dark:text-white">
              Synthesis Studio
            </span>
            <span className="text-[10.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              1-click output templates
            </span>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Studio drawer"
            title="Close (Esc)"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-white/[0.06] text-[#64748B] hover:text-[#111827] dark:hover:text-white transition cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Compact Live Workspace Strip */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#DCE3EE]/80 dark:border-white/10 bg-[#F8FAFD] dark:bg-white/[0.04] p-2 text-center">
        <div>
          <div className="text-xs font-bold tabular-nums text-[#1A73E8] dark:text-[#93C5FD]">
            {totalSources}
          </div>
          <div className="text-[10px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            Sources
          </div>
        </div>
        <div>
          <div className="text-xs font-bold tabular-nums text-[#111827] dark:text-white">
            {sessionsCount}
          </div>
          <div className="text-[10px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            Chats
          </div>
        </div>
        <div>
          <div className="text-xs font-bold tabular-nums text-[#8430CE] dark:text-[#D8B4FE]">
            {agentsCount}
          </div>
          <div className="text-[10px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            Agents
          </div>
        </div>
      </div>

      {/* Studio Generators (Drag-and-Drop Reorderable) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
            Output Formats
          </span>
          <span className="text-[10px] text-[#94A3B8]">Drag to reorder</span>
        </div>
        <Reorder.Group
          axis="y"
          values={modules}
          onReorder={handleReorder}
          className="flex flex-col gap-2"
        >
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Reorder.Item
                key={mod.id}
                value={mod}
                className="list-none"
              >
                <div className="group rounded-xl bg-white dark:bg-white/[0.04] border border-[#DCE3EE]/90 dark:border-white/10 hover:border-[#4285F4]/60 p-2.5 flex items-center gap-2 text-left transition-all hover:shadow-xs">
                  <GripVertical className="h-3.5 w-3.5 text-[#94A3B8] opacity-40 group-hover:opacity-100 cursor-grab active:cursor-grabbing shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      onSelectStudioPrompt(mod.prompt);
                      onClose?.();
                    }}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={cn(
                        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        mod.accent
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0 flex flex-col">
                      <span className="text-xs font-semibold text-[#111827] dark:text-white group-hover:text-[#1A73E8] dark:group-hover:text-[#93C5FD] truncate">
                        {mod.title}
                      </span>
                      <span className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8] truncate">
                        {mod.subtitle}
                      </span>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8] group-hover:text-[#4285F4] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                </div>
              </Reorder.Item>
            );
          })}
        </Reorder.Group>
      </div>

      {/* Compact Footer Links */}
      <div className="mt-auto pt-2 border-t border-[#E5E7EB]/80 dark:border-white/10 flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-[#4285F4]" />
            Workspace Context
          </span>
          <Link
            href={"/app/simulation" as Route}
            onClick={() => onClose?.()}
            className="inline-flex items-center gap-1 text-[#EC4899] hover:underline"
          >
            <Activity className="h-3 w-3" />
            Live Sim
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/app/settings/connectors"
            onClick={() => onClose?.()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFD] dark:bg-white/[0.04] hover:border-[#4285F4]/50 py-2 px-2 text-[11px] font-semibold text-[#374151] dark:text-[#E5E7EB] transition-colors"
          >
            <Cable className="h-3.5 w-3.5 text-[#4285F4]" />
            <span>Connectors</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              onSelectStudioPrompt(
                "What knowledge sources and uploaded files do I currently have available? "
              );
              onClose?.();
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#4285F4] to-[#9B72CB] hover:opacity-95 text-white py-2 px-2 text-[11px] font-semibold transition-opacity cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Query Sources</span>
          </button>
        </div>
      </div>
    </motion.aside>
  );
}
