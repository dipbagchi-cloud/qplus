"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { cn } from "@opal/utils";

export default function InfographicShowcase({
  badge = "Architecture Infographic",
  title = "Visualizing How Enterprise Context Multiplies AI Yield",
}: {
  badge?: string;
  title?: string;
}) {
  const [mode, setMode] = useState<"optimized" | "raw">("optimized");

  const stages = [
    {
      label: "1. Live ACL Guardrail",
      rawStat: "Post-filter risk",
      optStat: "18ms pre-filter",
      widthOpt: 96,
      widthRaw: 42,
    },
    {
      label: "2. Hybrid Context Graph",
      rawStat: "48,500 raw tokens",
      optStat: "9,300 high-signal tokens",
      widthOpt: 92,
      widthRaw: 28,
    },
    {
      label: "3. Smart Model Routing",
      rawStat: "$13.50 / 1M blended",
      optStat: "$4.85 / 1M blended",
      widthOpt: 88,
      widthRaw: 35,
    },
  ];

  return (
    <div className="rounded-20 border border-[#E4E0D5] bg-white p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(10,10,10,0.14)] flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-wider text-[#343CED]">
            {badge}
          </span>
          <h3 className="text-2xl font-bold text-[#0A0A0A]">{title}</h3>
        </div>

        {/* Mode Switcher */}
        <div className="inline-flex rounded-full bg-[#F6F3EB] border border-[#E4E0D5] p-1 gap-1 w-fit">
          <button
            type="button"
            onClick={() => setMode("optimized")}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer",
              mode === "optimized"
                ? "bg-[#343CED] text-white shadow-xs"
                : "text-[#4A4945] hover:text-[#0A0A0A]"
            )}
          >
            q.core Context Graph
          </button>
          <button
            type="button"
            onClick={() => setMode("raw")}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-bold transition-all cursor-pointer",
              mode === "raw"
                ? "bg-[#0A0A0A] text-[#D8FD49] shadow-xs"
                : "text-[#4A4945] hover:text-[#0A0A0A]"
            )}
          >
            Raw Unindexed LLM
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Animated SVG Flow Diagram */}
        <div className="lg:col-span-7 rounded-16 bg-[#0B0B11] text-white p-5 border border-[#262632]">
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-white/10">
            <span className="text-xs font-bold text-[#D8FD49]">
              Token Compression &amp; Grounding Flow
            </span>
            <span className="text-[11px] font-mono text-white/60">
              {mode === "optimized" ? "4.2x Output Density" : "0.9x Raw Baseline"}
            </span>
          </div>

          <svg viewBox="0 0 540 190" className="w-full h-44 sm:h-48">
            {/* Flow paths */}
            <path
              d="M78 45 C 150 45, 165 95, 240 95"
              stroke={mode === "optimized" ? "#343CED" : "#6B7280"}
              strokeWidth="4"
              strokeOpacity="0.45"
              fill="none"
            />
            <path
              d="M78 95 C 150 95, 165 95, 240 95"
              stroke={mode === "optimized" ? "#343CED" : "#6B7280"}
              strokeWidth="4"
              strokeOpacity="0.65"
              fill="none"
            />
            <path
              d="M78 145 C 150 145, 165 95, 240 95"
              stroke={mode === "optimized" ? "#343CED" : "#6B7280"}
              strokeWidth="4"
              strokeOpacity="0.45"
              fill="none"
            />

            <path
              d="M300 95 C 365 95, 385 52, 445 52"
              stroke={mode === "optimized" ? "#D8FD49" : "#EF4444"}
              strokeWidth={mode === "optimized" ? "5" : "2"}
              fill="none"
            />
            <path
              d="M300 95 C 365 95, 385 138, 445 138"
              stroke="#343CED"
              strokeWidth="3"
              strokeDasharray="6 4"
              fill="none"
            />

            {/* Animated Signal Dots */}
            <motion.circle
              cx={78}
              cy={45}
              r="5"
              fill={mode === "optimized" ? "#D8FD49" : "#EF4444"}
              initial={{ cx: 78, cy: 45 }}
              animate={{ cx: [78, 240, 445], cy: [45, 95, 52] }}
              transition={{ duration: 2.3, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.circle
              cx={78}
              cy={145}
              r="4"
              fill="#60A5FA"
              initial={{ cx: 78, cy: 145 }}
              animate={{ cx: [78, 240, 445], cy: [145, 95, 138] }}
              transition={{ duration: 2.8, delay: 0.7, repeat: Infinity, ease: "easeInOut" }}
            />

            {/* Left Nodes */}
            {[
              { y: 27, label: "Docs & Wikis" },
              { y: 77, label: "Code & Tickets" },
              { y: 127, label: "Chats & CRM" },
            ].map((n) => (
              <g key={n.label}>
                <rect x="8" y={n.y} width="96" height="34" rx="17" fill="#181926" stroke="#343CED" strokeOpacity="0.6" />
                <text x="56" y={n.y + 21} textAnchor="middle" fontSize="11" fontWeight="600" fill="#FFFFFF">
                  {n.label}
                </text>
              </g>
            ))}

            {/* Center Funnel */}
            <rect x="215" y="65" width="110" height="60" rx="18" fill={mode === "optimized" ? "#343CED" : "#374151"} />
            <text x="270" y="92" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FFFFFF">
              {mode === "optimized" ? "Context Engine" : "Full Prompt"}
            </text>
            <text x="270" y="110" textAnchor="middle" fontSize="10" fontWeight="700" fill="#D8FD49">
              {mode === "optimized" ? "-81% Noise" : "Unfiltered"}
            </text>

            {/* Right Outcome Nodes */}
            <rect x="420" y="28" width="112" height="44" rx="14" fill={mode === "optimized" ? "#D8FD49" : "#27272A"} />
            <text x="476" y="48" textAnchor="middle" fontSize="11" fontWeight="800" fill={mode === "optimized" ? "#0A0A0A" : "#FFFFFF"}>
              {mode === "optimized" ? "Verified Answer" : "Slow / High Cost"}
            </text>
            <text x="476" y="62" textAnchor="middle" fontSize="10" fontWeight="600" fill={mode === "optimized" ? "#0A0A0A" : "#FCA5A5"}>
              {mode === "optimized" ? "9.3k tokens" : "48.5k tokens"}
            </text>

            <rect x="420" y="114" width="112" height="44" rx="14" fill="#161829" stroke="#343CED" />
            <text x="476" y="134" textAnchor="middle" fontSize="11" fontWeight="700" fill="#FFFFFF">
              ACL Enforcement
            </text>
            <text x="476" y="148" textAnchor="middle" fontSize="10" fontWeight="600" fill="#D8FD49">
              {mode === "optimized" ? "100% Scoped" : "Manual Checks"}
            </text>
          </svg>
        </div>

        {/* Right: Efficiency Bars */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {stages.map((st) => {
            const pct = mode === "optimized" ? st.widthOpt : st.widthRaw;
            const stat = mode === "optimized" ? st.optStat : st.rawStat;
            return (
              <div
                key={st.label}
                className="rounded-16 border border-[#E4E0D5] bg-[#FAF9F5] p-4 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0A0A0A]">
                    {st.label}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-bold font-mono",
                      mode === "optimized"
                        ? "bg-[#D8FD49] text-[#0A0A0A]"
                        : "bg-[#EFEBE0] text-[#4A4945]"
                    )}
                  >
                    {stat}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#E4E0D5] overflow-hidden">
                  <motion.div
                    initial={false}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    className={cn(
                      "h-full rounded-full",
                      mode === "optimized"
                        ? "bg-gradient-to-r from-[#343CED] to-[#D8FD49]"
                        : "bg-[#5C5A54]"
                    )}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
