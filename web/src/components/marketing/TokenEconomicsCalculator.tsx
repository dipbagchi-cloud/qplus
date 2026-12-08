"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  SvgArrowRight,
  SvgCheckCircle,
  SvgCpu,
  SvgNetworkGraph,
  SvgShield,
  SvgSparkle,
} from "@opal/icons";
import { cn } from "@opal/utils";

type ComplexityKey = "lookup" | "balanced" | "agentic";

interface ComplexityProfile {
  label: string;
  desc: string;
  rawTokensPerTask: number;
  rawFrontierRatePer1M: number;
  defaultRoutingBlend: number;
}

const COMPLEXITY_PROFILES: Record<ComplexityKey, ComplexityProfile> = {
  lookup: {
    label: "Quick Lookups",
    desc: "FAQ search, policy checks & doc lookups",
    rawTokensPerTask: 14500,
    rawFrontierRatePer1M: 9.0,
    defaultRoutingBlend: 0.24,
  },
  balanced: {
    label: "Balanced Enterprise",
    desc: "Cross-app synthesis, drafting & ticket triage",
    rawTokensPerTask: 26800,
    rawFrontierRatePer1M: 11.5,
    defaultRoutingBlend: 0.36,
  },
  agentic: {
    label: "Agentic Heavy",
    desc: "Multi-hop research, PR analysis & MCP tools",
    rawTokensPerTask: 48500,
    rawFrontierRatePer1M: 13.5,
    defaultRoutingBlend: 0.52,
  },
};

const DEPARTMENTS = [
  { name: "Engineering & Platform", share: 0.36, yieldBoost: 1.08, timeMin: 14 },
  { name: "Sales & GTM", share: 0.24, yieldBoost: 1.04, timeMin: 11 },
  { name: "Customer Support", share: 0.22, yieldBoost: 1.12, timeMin: 9 },
  { name: "People & Finance Ops", share: 0.18, yieldBoost: 1.02, timeMin: 8 },
];

function formatMoney(amount: number): string {
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (amount >= 1_000) {
    return `$${Math.round(amount / 1_000).toLocaleString()}k`;
  }
  return `$${Math.round(amount).toLocaleString()}`;
}

function formatCompactNumber(num: number): string {
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
  return num.toLocaleString();
}

export default function TokenEconomicsCalculator({
  compact = false,
  defaultWorkload = "balanced",
}: {
  compact?: boolean;
  defaultWorkload?: ComplexityKey;
}) {
  const [users, setUsers] = useState(2500);
  const [tasksPerDay, setTasksPerDay] = useState(14);
  const [complexity, setComplexity] = useState<ComplexityKey>(defaultWorkload);

  const [precisionRetrieval, setPrecisionRetrieval] = useState(true);
  const [smartRouting, setSmartRouting] = useState(true);
  const [boundedHarness, setBoundedHarness] = useState(true);
  const [activeDept, setActiveDept] = useState(0);

  const sim = useMemo(() => {
    const profile = COMPLEXITY_PROFILES[complexity];
    const workDaysPerYear = 250;
    const annualTasks = users * tasksPerDay * workDaysPerYear;
    const monthlyTasks = annualTasks / 12;

    // Baseline unoptimized frontier setup (context stuffing + single frontier model + unbounded loops)
    const rawTokensPerTask = profile.rawTokensPerTask * 1.18;
    const rawCostPerTask = (rawTokensPerTask / 1_000_000) * profile.rawFrontierRatePer1M;
    const rawAnnualSpend = annualTasks * rawCostPerTask;

    // Apply architectural efficiency levers
    let tokenMultiplier = 1.18;
    if (precisionRetrieval) tokenMultiplier *= 0.24; // 76% context reduction via indexed semantic + ACL chunks
    if (boundedHarness) tokenMultiplier *= 0.68; // 32% loop/retry overhead saved

    const optimizedTokensPerTask = Math.round(profile.rawTokensPerTask * tokenMultiplier);
    const effectiveRatePer1M = smartRouting
      ? profile.rawFrontierRatePer1M * profile.defaultRoutingBlend
      : profile.rawFrontierRatePer1M;

    const optimizedCostPerTask = (optimizedTokensPerTask / 1_000_000) * effectiveRatePer1M;
    const optimizedAnnualSpend = annualTasks * optimizedCostPerTask;
    const annualSavings = Math.max(0, rawAnnualSpend - optimizedAnnualSpend);
    const tokenReductionPct = Math.round(
      Math.max(0, ((rawTokensPerTask - optimizedTokensPerTask) / rawTokensPerTask) * 100)
    );
    const costReductionPct = Math.round(
      Math.max(0, ((rawCostPerTask - optimizedCostPerTask) / rawCostPerTask) * 100)
    );

    const tokenYieldScore = Math.min(
      98,
      Math.round(
        34 +
          (precisionRetrieval ? 30 : 0) +
          (smartRouting ? 20 : 0) +
          (boundedHarness ? 14 : 0)
      )
    );

    const primaryDriver = !precisionRetrieval
      ? "Unindexed context stuffing is inflating prompt tokens by ~4.1x."
      : !smartRouting
        ? "Routing 100% of routine queries to top-tier frontier models increases blended $/1M token cost by ~2.6x."
        : !boundedHarness
          ? "Unbounded multi-step agent retries add ~32% recursive input token overhead."
          : "All three Token Economics levers are active—capturing peak Token Yield with ACL-verified context.";

    return {
      annualTasks,
      monthlyTasks,
      rawTokensPerTask: Math.round(rawTokensPerTask),
      optimizedTokensPerTask,
      rawCostPerTask,
      optimizedCostPerTask,
      rawAnnualSpend,
      optimizedAnnualSpend,
      annualSavings,
      tokenReductionPct,
      costReductionPct,
      tokenYieldScore,
      primaryDriver,
    };
  }, [
    users,
    tasksPerDay,
    complexity,
    precisionRetrieval,
    smartRouting,
    boundedHarness,
  ]);

  return (
    <div className="rounded-20 border border-[#26262E] bg-[#0B0B10] text-white overflow-hidden shadow-[0_28px_70px_-24px_rgba(10,10,10,0.45)]">
      {/* Top Header Strip */}
      <div className="border-b border-white/10 px-6 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#13131C] via-[#0F1228] to-[#0B0B10]">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-12 bg-[#343CED] text-white shadow-sm">
            <SvgNetworkGraph size={18} className="stroke-current" />
          </span>
          <div className="flex flex-col">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#D8FD49]">
              Interactive Token Economics Engine
            </span>
            <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              Model your Cost-per-Outcome &amp; Token Yield
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#D8FD49]/15 border border-[#D8FD49]/40 text-[#D8FD49] px-3 py-1 text-xs font-bold">
            Token Yield: {sim.tokenYieldScore}/100
          </span>
          {!compact && (
            <Link
              href="/auth/signup"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#343CED] hover:bg-[#4850F2] text-white px-4 py-1.5 text-xs font-semibold transition-colors"
            >
              <span>Deploy Live</span>
              <SvgArrowRight size={13} className="stroke-current" />
            </Link>
          )}
        </div>
      </div>

      {/* Main Interactive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="lg:col-span-5 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col gap-6 bg-[#101017]">
          {/* Slider 1: Users */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="te-users"
                className="text-xs font-bold uppercase tracking-wider text-white/70"
              >
                Active AI Employees
              </label>
              <span className="text-sm font-bold text-[#D8FD49] font-mono">
                {users.toLocaleString()} seats
              </span>
            </div>
            <input
              id="te-users"
              type="range"
              min={250}
              max={25000}
              step={250}
              value={users}
              onChange={(e) => setUsers(Number(e.target.value))}
              className="w-full accent-[#343CED] cursor-pointer h-2 rounded-full bg-white/15"
            />
            <div className="flex justify-between text-[11px] text-white/40 font-mono">
              <span>250</span>
              <span>10,000</span>
              <span>25,000</span>
            </div>
          </div>

          {/* Slider 2: Daily Tasks */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="te-tasks"
                className="text-xs font-bold uppercase tracking-wider text-white/70"
              >
                Daily AI Tasks / Employee
              </label>
              <span className="text-sm font-bold text-[#D8FD49] font-mono">
                {tasksPerDay} tasks/day
              </span>
            </div>
            <input
              id="te-tasks"
              type="range"
              min={4}
              max={40}
              step={2}
              value={tasksPerDay}
              onChange={(e) => setTasksPerDay(Number(e.target.value))}
              className="w-full accent-[#343CED] cursor-pointer h-2 rounded-full bg-white/15"
            />
            <div className="flex justify-between text-[11px] text-white/40 font-mono">
              <span>4/day</span>
              <span>20/day</span>
              <span>40/day</span>
            </div>
          </div>

          {/* Workload Mix */}
          <div className="flex flex-col gap-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-white/70">
              Enterprise Workload Complexity
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(COMPLEXITY_PROFILES) as ComplexityKey[]).map((key) => {
                const active = complexity === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setComplexity(key)}
                    className={cn(
                      "rounded-12 px-2.5 py-2 text-xs font-semibold border transition-all cursor-pointer text-center",
                      active
                        ? "bg-[#343CED] border-[#5C64F6] text-white shadow-sm"
                        : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10"
                    )}
                  >
                    {COMPLEXITY_PROFILES[key].label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-white/55">
              {COMPLEXITY_PROFILES[complexity].desc} ·{" "}
              <span className="text-white/80 font-mono">
                {formatCompactNumber(sim.monthlyTasks)} tasks/mo
              </span>
            </p>
          </div>

          {/* Architectural Levers */}
          <div className="flex flex-col gap-2.5 pt-1">
            <span className="text-xs font-bold uppercase tracking-wider text-white/70">
              Architectural Efficiency Levers
            </span>
            {[
              {
                label: "Indexed Precision Retrieval",
                sub: "Pre-chunked ACL retrieval vs raw doc stuffing (-76% tokens)",
                checked: precisionRetrieval,
                toggle: () => setPrecisionRetrieval((v) => !v),
              },
              {
                label: "Model-Agnostic Auto-Routing",
                sub: "Routes routine tasks to fast tiers (-60% blended $/1M)",
                checked: smartRouting,
                toggle: () => setSmartRouting((v) => !v),
              },
              {
                label: "Bounded Agent Harness",
                sub: "Tool caching & loop circuit breakers (-32% retries)",
                checked: boundedHarness,
                toggle: () => setBoundedHarness((v) => !v),
              },
            ].map((lever) => (
              <button
                key={lever.label}
                type="button"
                onClick={lever.toggle}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-12 border px-3.5 py-2.5 text-left transition-all cursor-pointer",
                  lever.checked
                    ? "bg-[#343CED]/15 border-[#343CED]/60"
                    : "bg-white/5 border-white/10 opacity-75"
                )}
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-white">
                    {lever.label}
                  </span>
                  <span className="text-[11px] text-white/55 truncate">
                    {lever.sub}
                  </span>
                </div>
                <span
                  className={cn(
                    "inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors",
                    lever.checked ? "bg-[#D8FD49]" : "bg-white/20"
                  )}
                >
                  <span
                    className={cn(
                      "h-4 w-4 rounded-full transition-transform",
                      lever.checked
                        ? "translate-x-4 bg-[#0A0A0A]"
                        : "translate-x-0 bg-white"
                    )}
                  />
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Right Live Output & Comparison */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          {/* KPI Comparison Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <motion.div
              layout
              className="rounded-16 border border-white/10 bg-white/5 p-4 flex flex-col gap-1"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                Cost / Task Delta
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-[#D8FD49] font-mono">
                  ${sim.optimizedCostPerTask.toFixed(2)}
                </span>
                <span className="text-xs text-white/45 line-through font-mono">
                  ${sim.rawCostPerTask.toFixed(2)}
                </span>
              </div>
              <span className="text-xs text-white/70">
                {sim.costReductionPct}% lower cost per outcome
              </span>
            </motion.div>

            <motion.div
              layout
              className="rounded-16 border border-white/10 bg-white/5 p-4 flex flex-col gap-1"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                Tokens / Outcome
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-white font-mono">
                  {formatCompactNumber(sim.optimizedTokensPerTask)}
                </span>
                <span className="text-xs text-white/45 line-through font-mono">
                  {formatCompactNumber(sim.rawTokensPerTask)}
                </span>
              </div>
              <span className="text-xs text-white/70">
                {sim.tokenReductionPct}% context token waste removed
              </span>
            </motion.div>

            <motion.div
              layout
              className="rounded-16 border border-[#343CED]/60 bg-gradient-to-br from-[#343CED]/25 to-[#161830] p-4 flex flex-col gap-1"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#D8FD49]">
                Projected Annual Savings
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-white font-mono">
                {formatMoney(sim.annualSavings)}
              </span>
              <span className="text-xs text-white/75">
                vs unrouted frontier baseline ({formatMoney(sim.rawAnnualSpend)}/yr)
              </span>
            </motion.div>
          </div>

          {/* Live Animated Token Stream Conduit (responds to sliders & levers) */}
          <div className="rounded-16 border border-white/10 bg-[#0D0F18] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D8FD49]">
                <span className="h-2 w-2 rounded-full bg-[#D8FD49] animate-pulse" />
                Live Token Routing Simulation
              </span>
              <span className="text-[11px] font-mono text-white/70">
                {formatCompactNumber(sim.rawTokensPerTask)} raw →{" "}
                <strong className="text-[#D8FD49]">
                  {formatCompactNumber(sim.optimizedTokensPerTask)} optimized
                </strong>
              </span>
            </div>

            <svg viewBox="0 0 560 92" className="w-full h-20 overflow-visible">
              {/* Conduit Tracks */}
              <path
                d="M46 46 C 120 18, 175 18, 250 46"
                stroke="#343CED"
                strokeOpacity={precisionRetrieval ? "0.7" : "0.22"}
                strokeWidth="2.5"
                fill="none"
              />
              <path
                d="M46 46 C 120 74, 175 74, 250 46"
                stroke="#F59E0B"
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeDasharray="4 4"
                fill="none"
              />
              <path
                d="M250 46 L 495 46"
                stroke={smartRouting ? "#D8FD49" : "#EF4444"}
                strokeOpacity="0.75"
                strokeWidth="3"
                fill="none"
              />

              {/* Animated Flowing Token Packets */}
              {[0, 0.7, 1.4].map((delaySec, idx) => (
                <motion.circle
                  key={`pkt-top-${idx}-${precisionRetrieval}-${smartRouting}-${boundedHarness}`}
                  cx={46}
                  cy={46}
                  r={precisionRetrieval ? 4 : 6}
                  fill={precisionRetrieval ? "#D8FD49" : "#FF5A36"}
                  initial={{ cx: 46, cy: 46 }}
                  animate={{
                    cx: [46, 148, 250, 380, 495],
                    cy: [46, 25, 46, 46, 46],
                  }}
                  transition={{
                    duration: smartRouting ? 2.0 : 3.2,
                    delay: delaySec,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                />
              ))}
              {[0.35, 1.15].map((delaySec, idx) => (
                <motion.circle
                  key={`pkt-bot-${idx}-${precisionRetrieval}-${boundedHarness}`}
                  cx={46}
                  cy={46}
                  r="3.5"
                  fill={boundedHarness ? "#60A5FA" : "#EF4444"}
                  initial={{ cx: 46, cy: 46 }}
                  animate={{
                    cx: [46, 148, 250, 495],
                    cy: [46, 67, 46, 46],
                  }}
                  transition={{
                    duration: boundedHarness ? 2.4 : 3.8,
                    delay: delaySec,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                />
              ))}

              {/* Nodes */}
              <rect x="6" y="28" width="84" height="36" rx="12" fill="#181B2C" stroke="#343CED" />
              <text x="48" y="45" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#FFFFFF">
                Raw Stream
              </text>
              <text x="48" y="57" textAnchor="middle" fontSize="9" fontWeight="600" fill="#93A3FF">
                {users.toLocaleString()} seats
              </text>

              <rect
                x="196"
                y="24"
                width="108"
                height="44"
                rx="14"
                fill={precisionRetrieval ? "#343CED" : "#374151"}
              />
              <text x="250" y="44" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FFFFFF">
                Qplus+ Context
              </text>
              <text x="250" y="57" textAnchor="middle" fontSize="9" fontWeight="700" fill="#D8FD49">
                -{sim.tokenReductionPct}% waste
              </text>

              <rect
                x="442"
                y="26"
                width="112"
                height="40"
                rx="12"
                fill={sim.costReductionPct >= 60 ? "#D8FD49" : "#27272A"}
              />
              <text
                x="498"
                y="44"
                textAnchor="middle"
                fontSize="10"
                fontWeight="800"
                fill={sim.costReductionPct >= 60 ? "#0A0A0A" : "#FFFFFF"}
              >
                {formatMoney(sim.annualSavings)} Saved
              </text>
              <text
                x="498"
                y="57"
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill={sim.costReductionPct >= 60 ? "#0A0A0A" : "#FCA5A5"}
              >
                {sim.tokenYieldScore}/100 Yield
              </text>
            </svg>
          </div>

          {/* Animated Comparison Bars */}
          <div className="rounded-16 border border-white/10 bg-[#12121B] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                Annualized Token Spend Comparison
              </span>
              <span className="text-xs font-mono text-[#D8FD49]">
                {sim.costReductionPct}% reduction
              </span>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs text-white/70">
                  <span>Ungrounded Frontier Baseline</span>
                  <span className="font-mono font-semibold text-white">
                    {formatMoney(sim.rawAnnualSpend)} / yr
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden">
                  <motion.div
                    initial={false}
                    animate={{ width: "100%" }}
                    transition={{ duration: 0.45, ease: "easeOut" }}
                    className="h-full rounded-full bg-white/35"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs text-white">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <SvgSparkle size={13} className="stroke-[#D8FD49]" />
                    Qplus+ Optimized Architecture
                  </span>
                  <span className="font-mono font-bold text-[#D8FD49]">
                    {formatMoney(sim.optimizedAnnualSpend)} / yr
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden">
                  <motion.div
                    initial={false}
                    animate={{
                      width: `${Math.max(
                        8,
                        Math.min(
                          100,
                          (sim.optimizedAnnualSpend / Math.max(1, sim.rawAnnualSpend)) *
                            100
                        )
                      )}%`,
                    }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className="h-full rounded-full bg-gradient-to-r from-[#343CED] to-[#D8FD49]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Departmental Value-Per-Token Breakdown */}
          {!compact && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-white/70">
                  Departmental Value-Per-Token Allocation
                </span>
                <span className="text-[11px] text-white/50">
                  Click row to inspect yield
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEPARTMENTS.map((dept, i) => {
                  const isSel = activeDept === i;
                  const deptTasks = Math.round(sim.monthlyTasks * dept.share);
                  const hoursSaved = Math.round((deptTasks * dept.timeMin) / 60);
                  const yieldPct = Math.min(
                    99,
                    Math.round(sim.tokenYieldScore * dept.yieldBoost)
                  );
                  return (
                    <button
                      key={dept.name}
                      type="button"
                      onClick={() => setActiveDept(i)}
                      className={cn(
                        "rounded-12 border p-3.5 text-left transition-all cursor-pointer flex flex-col gap-2",
                        isSel
                          ? "bg-[#1A1D3A] border-[#343CED]"
                          : "bg-white/5 border-white/10 hover:bg-white/10"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">
                          {dept.name}
                        </span>
                        <span className="text-[11px] font-mono text-[#D8FD49] font-bold">
                          {yieldPct}% yield
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <motion.div
                          initial={false}
                          animate={{ width: `${yieldPct}%` }}
                          transition={{ duration: 0.4 }}
                          className="h-full rounded-full bg-[#343CED]"
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-white/60 font-mono">
                        <span>{formatCompactNumber(deptTasks)} tasks/mo</span>
                        <span>{formatCompactNumber(hoursSaved)} hrs reclaimed</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* FinOps Diagnosis Callout */}
          <div className="rounded-12 bg-[#161829] border border-[#343CED]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D8FD49] text-[#0A0A0A]">
                <SvgCheckCircle size={12} className="stroke-current" />
              </span>
              <p className="text-xs text-white/85 leading-relaxed">
                <strong className="text-white">FinOps Telemetry:</strong>{" "}
                {sim.primaryDriver}
              </p>
            </div>
            <Link
              href="/ai-token-economics"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#D8FD49] hover:underline shrink-0"
            >
              <span>Full Breakdown</span>
              <SvgArrowRight size={12} className="stroke-current" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
