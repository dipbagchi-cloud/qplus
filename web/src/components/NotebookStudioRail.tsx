"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, Reorder } from "motion/react";
import {
  AudioWaveform,
  BookOpen,
  Cable,
  ChevronRight,
  FileText,
  GitBranch,
  GripVertical,
  Layers,
  Sparkles,
  Upload,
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
    title: "Audio-Style Briefing",
    subtitle: "Two-host style executive synthesis",
    icon: AudioWaveform,
    accent: "bg-[#D8FD49] text-[#0A0A0A]",
    prompt:
      "Generate a crisp conversational executive briefing script summarizing the key insights, tensions, and decisions from our sources about ",
  },
  {
    id: "mind-map",
    title: "Knowledge Graph Map",
    subtitle: "Entity & relationship breakdown",
    icon: GitBranch,
    accent: "bg-[#ECEEFF] text-[#343CED]",
    prompt:
      "Map out the connected projects, people, tickets, and dependencies across our workspace sources for ",
  },
  {
    id: "study-guide",
    title: "Deep Research Brief",
    subtitle: "Structured citations & takeaways",
    icon: FileText,
    accent: "bg-[#E6FAF0] text-[#0B875B]",
    prompt:
      "Produce a structured research report with inline source citations and verified recommendations covering ",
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
  const [pulseWave, setPulseWave] = useState(true);
  const [modules, setModules] = useState(STUDIO_MODULES);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("qplus_studio_modules_order");
      if (saved) {
        const ids = JSON.parse(saved) as string[];
        const sorted = ids
          .map((id) => STUDIO_MODULES.find((m) => m.id === id))
          .filter((m): m is (typeof STUDIO_MODULES)[number] => Boolean(m));
        if (sorted.length === STUDIO_MODULES.length) {
          setModules(sorted);
        }
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const handleReorder = (next: typeof STUDIO_MODULES) => {
    setModules(next);
    try {
      window.localStorage.setItem(
        "qplus_studio_modules_order",
        JSON.stringify(next.map((m) => m.id))
      );
    } catch {
      // Ignore
    }
  };
  const totalSources = connectedSourcesCount + attachedFilesCount;

  // Radial SVG ring geometry
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const yieldScore = totalSources > 0 ? 88 : 64;
  const strokeDashoffset = circumference * (1 - yieldScore / 100);

  return (
    <div className="h-full w-full p-2.5 pl-1.5">
      <aside
        aria-label="Notebook Studio and Live Infographics"
        className="h-full w-full flex flex-col gap-4 p-4 pb-20 overflow-y-auto rounded-20 bg-background-neutral-00/80 backdrop-blur-xl border border-border-01/90 shadow-[0_20px_50px_-18px_rgba(10,10,10,0.14)]"
      >
      {/* Studio Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-12 bg-[#343CED] text-white shadow-xs">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <div className="flex flex-col">
            <span className="text-xs font-bold text-text-05">
              Notebook Studio
            </span>
            <span className="text-[10px] font-medium text-text-03">
              Live Graphics &amp; Synthesis
            </span>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Collapse Studio panel"
            className="rounded-full border border-border-01 bg-background-neutral-00 px-2 py-1 text-[11px] font-semibold text-text-03 hover:text-text-05 cursor-pointer"
          >
            Hide
          </button>
        )}
      </div>

      {/* Infographic Card 1: Radial Context & Token Yield SVG */}
      <div className="rounded-16 bg-[#0B0B11] text-white border border-[#262632] p-4 flex flex-col gap-3 shadow-md">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#D8FD49]">
            Workspace Context Yield
          </span>
          <span className="text-[10px] font-mono text-white/60">
            Live Telemetry
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={radius}
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="7"
                fill="none"
              />
              <motion.circle
                cx="40"
                cy="40"
                r={radius}
                stroke="url(#studioYieldGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset }}
                transition={{ duration: 0.9, ease: "easeOut" }}
              />
              <defs>
                <linearGradient id="studioYieldGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#343CED" />
                  <stop offset="100%" stopColor="#D8FD49" />
                </linearGradient>
              </defs>
            </svg>
            <span className="absolute text-sm font-bold font-mono text-white">
              {yieldScore}%
            </span>
          </div>

          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
            <div className="flex justify-between text-xs">
              <span className="text-white/70">Sources</span>
              <span className="font-mono font-bold text-[#D8FD49]">
                {totalSources}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-white/70">Notebooks</span>
              <span className="font-mono font-bold text-white">
                {sessionsCount}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-white/70">Agents</span>
              <span className="font-mono font-bold text-white">
                {agentsCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Infographic Card 2: Mini Animated Neural Graph SVG */}
      <div className="rounded-16 bg-background-neutral-00 border border-border-01 p-4 flex flex-col gap-2.5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-text-05 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-[#343CED]" />
            Context Mesh
          </span>
          <button
            type="button"
            onClick={() => setPulseWave((v) => !v)}
            className="text-[10px] font-mono text-text-03 hover:text-[#343CED] cursor-pointer"
          >
            {pulseWave ? "Live" : "Paused"}
          </button>
        </div>

        <svg viewBox="0 0 260 110" className="w-full h-24 overflow-visible">
          {/* Connector Curves */}
          <path
            d="M36 25 C 85 25, 95 55, 130 55"
            stroke="#343CED"
            strokeOpacity="0.4"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M36 85 C 85 85, 95 55, 130 55"
            stroke="#343CED"
            strokeOpacity="0.4"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M130 55 C 165 55, 180 25, 224 25"
            stroke="#343CED"
            strokeOpacity="0.55"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M130 55 C 165 55, 180 85, 224 85"
            stroke="#343CED"
            strokeOpacity="0.55"
            strokeWidth="2"
            fill="none"
          />

          {/* Travelling light pulses */}
          {pulseWave && (
            <>
              <motion.circle
                cx={36}
                cy={25}
                r="3.5"
                fill="#D8FD49"
                stroke="#0A0A0A"
                strokeWidth="1"
                initial={{ cx: 36, cy: 25 }}
                animate={{ cx: [36, 130, 224], cy: [25, 55, 25] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.circle
                cx={36}
                cy={85}
                r="3.5"
                fill="#343CED"
                initial={{ cx: 36, cy: 85 }}
                animate={{ cx: [36, 130, 224], cy: [85, 55, 85] }}
                transition={{
                  duration: 2.6,
                  delay: 0.6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            </>
          )}

          {/* Left Source Nodes */}
          <g>
            <rect x="6" y="11" width="54" height="26" rx="13" fill="#ECEEFF" stroke="#343CED" strokeOpacity="0.35" />
            <text x="33" y="28" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#343CED">
              Apps
            </text>
          </g>
          <g>
            <rect x="6" y="71" width="54" height="26" rx="13" fill="#EFEBE0" stroke="#CFC9B8" />
            <text x="33" y="88" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#242422">
              Files
            </text>
          </g>

          {/* Center Qplus Core */}
          <circle cx="130" cy="55" r="21" fill="#343CED" />
          <text x="130" y="58" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#FFFFFF">
            Q+ AI
          </text>

          {/* Right Outputs */}
          <g>
            <rect x="196" y="11" width="58" height="26" rx="13" fill="#D8FD49" />
            <text x="225" y="28" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0A0A0A">
              Brief
            </text>
          </g>
          <g>
            <rect x="196" y="71" width="58" height="26" rx="13" fill="#0A0A0A" />
            <text x="225" y="88" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#D8FD49">
              Cited
            </text>
          </g>
        </svg>
      </div>

      {/* Studio Generators (Drag-and-Drop Reorderable) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-03">
            Notebook Studio Outputs
          </span>
          <span className="text-[10px] text-text-03">Drag to arrange</span>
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
                <div className="group rounded-16 bg-background-neutral-00 border border-border-01 hover:border-[#343CED] p-2.5 flex items-center gap-2.5 text-left transition-all hover:shadow-xs">
                  <GripVertical className="h-3.5 w-3.5 text-text-03 opacity-45 group-hover:opacity-100 cursor-grab active:cursor-grabbing shrink-0" />
                  <button
                    type="button"
                    onClick={() => onSelectStudioPrompt(mod.prompt)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={cn(
                        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-12",
                        mod.accent
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex-1 min-w-0 flex flex-col">
                      <span className="text-xs font-bold text-text-05 group-hover:text-[#343CED] dark:group-hover:text-[#8E96FF] truncate">
                        {mod.title}
                      </span>
                      <span className="text-[11px] text-text-03 truncate">
                        {mod.subtitle}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-text-02 group-hover:text-[#343CED] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                </div>
              </Reorder.Item>
            );
          })}
        </Reorder.Group>
      </div>

      {/* Quick Sources Capsule */}
      <div className="mt-auto rounded-16 bg-background-neutral-00 border border-border-01 p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-text-05 flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-[#343CED]" />
            Sources Status
          </span>
          <span className="text-[11px] font-mono text-text-03">
            {totalSources} active
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/app/settings/connectors"
            className="inline-flex items-center justify-center gap-1.5 rounded-12 border border-border-01 bg-background-tint-01 hover:bg-[#ECEEFF] hover:text-[#343CED] py-2 px-2 text-[11px] font-semibold text-text-04 transition-colors"
          >
            <Cable className="h-3.5 w-3.5" />
            <span>Connectors</span>
          </Link>
          <button
            type="button"
            onClick={() =>
              onSelectStudioPrompt(
                "What knowledge sources and uploaded files do I currently have available? "
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-12 bg-[#343CED] hover:bg-[#272EB8] text-white py-2 px-2 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Query Sources</span>
          </button>
        </div>
      </div>
      </aside>
    </div>
  );
}
