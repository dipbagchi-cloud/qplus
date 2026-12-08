"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  SvgArrowRight,
  SvgCheckCircle,
  SvgCpu,
  SvgLock,
  SvgNetworkGraph,
  SvgSearch,
  SvgSparkle,
} from "@opal/icons";
import { SvgOnyxLogo } from "@opal/logos";
import { cn } from "@opal/utils";

interface Scenario {
  id: string;
  label: string;
  department: string;
  prompt: string;
  sources: { app: string; doc: string; latency: string }[];
  tokensSaved: string;
  modelRoute: string;
  answer: string;
  citations: string[];
}

const SCENARIOS: Scenario[] = [
  {
    id: "incident",
    label: "Incident Root Cause",
    department: "Engineering",
    prompt: "Why did checkout latency spike after Thursday's release?",
    sources: [
      { app: "GitHub", doc: "PR #1482: Cache key refactor", latency: "38ms" },
      { app: "Jira", doc: "ENG-904: Checkout p99 alert", latency: "44ms" },
      { app: "Slack", doc: "#inc-payments postmortem", latency: "29ms" },
    ],
    tokensSaved: "1,480 tokens (vs 24k raw · 93% leaner)",
    modelRoute: "Auto-Routed: Fast Rerank → Reasoning",
    answer:
      "PR #1482 changed the Redis session prefix without migrating the warm pool, triggering cache misses across 3 checkout workers. Rollback patch PR #1489 restored p99 latency to 42ms.",
    citations: ["GitHub PR #1482", "Jira ENG-904", "Slack #inc-payments"],
  },
  {
    id: "gtm",
    label: "Executive Deal Brief",
    department: "Sales & GTM",
    prompt: "Prepare an executive risk & expansion brief for Acme Financial.",
    sources: [
      { app: "Salesforce", doc: "Acme Q4 Renewal Opportunity", latency: "51ms" },
      { app: "Drive", doc: "Acme Security Questionnaire v3", latency: "34ms" },
      { app: "Confluence", doc: "SOC 2 Type II Attestation", latency: "27ms" },
    ],
    tokensSaved: "1,720 tokens (vs 28k raw · 94% leaner)",
    modelRoute: "Auto-Routed: Context Synthesis Tier",
    answer:
      "Acme Financial ($420k ARR) is blocked solely on SSO group-sync validation due Friday. Security questionnaires passed SOC 2 controls; propose 1,200-seat AI Search expansion.",
    citations: ["Salesforce Opp #882", "Drive Security Q3", "Confluence SOC2"],
  },
  {
    id: "security",
    label: "ACL & Security Audit",
    department: "IT & Security",
    prompt: "Verify which external contractors can view Project Helios docs.",
    sources: [
      { app: "Okta", doc: "Group: helios-fte-only", latency: "22ms" },
      { app: "Drive", doc: "Folder ACL Permissions Audit", latency: "41ms" },
      { app: "Notion", doc: "Helios Architecture RFCs", latency: "36ms" },
    ],
    tokensSaved: "1,190 tokens (vs 19k raw · 94% leaner)",
    modelRoute: "ACL Policy Filter Active (Zero Leak)",
    answer:
      "Zero external contractors hold read access to Project Helios. Live ACL sync enforced across 142 Drive docs and 18 Notion pages strictly scoped to Okta group helios-fte-only.",
    citations: ["Okta Policy #44", "Drive ACL Report", "Notion RFC Index"],
  },
];

const PIPELINE_STEPS = [
  { id: "acl", label: "1. Live ACL Check" },
  { id: "retrieve", label: "2. Hybrid Context Graph" },
  { id: "route", label: "3. Smart Token Router" },
  { id: "cite", label: "4. Grounded Answer" },
];

export default function AiLiveCanvas({
  onLaunchPrompt,
}: {
  onLaunchPrompt?: (prompt: string) => void;
}) {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(3);
  const [autoPlay, setAutoPlay] = useState(true);

  const scenario = SCENARIOS[scenarioIdx]!;

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => {
        if (prev < PIPELINE_STEPS.length - 1) return prev + 1;
        setScenarioIdx((s) => (s + 1) % SCENARIOS.length);
        return 0;
      });
    }, 1850);
    return () => clearInterval(timer);
  }, [autoPlay]);

  const handleSelectScenario = (idx: number) => {
    setScenarioIdx(idx);
    setStepIdx(3);
  };

  return (
    <div className="rounded-20 bg-[#0B0B11] text-white border border-[#262633] shadow-[0_30px_80px_-24px_rgba(10,10,10,0.45)] overflow-hidden">
      {/* Top Scenario Switcher Bar */}
      <div className="px-5 py-3.5 border-b border-white/10 bg-[#12121D] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <SvgOnyxLogo size={22} variant="dark" />
          <span className="text-xs font-bold tracking-wide text-white/90">
            Live AI Context &amp; Token Orchestrator
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#D8FD49]/15 border border-[#D8FD49]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#D8FD49]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D8FD49] animate-pulse" />
            Live Simulation
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {SCENARIOS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSelectScenario(idx)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer",
                scenarioIdx === idx
                  ? "bg-[#343CED] text-white"
                  : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
              )}
            >
              {s.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAutoPlay((v) => !v)}
            className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] font-mono text-white/65 hover:text-white cursor-pointer"
          >
            {autoPlay ? "Pause" : "Play"}
          </button>
        </div>
      </div>

      {/* Interactive Split Telemetry Canvas */}
      <div className="p-5 sm:p-6 flex flex-col gap-5">
        {/* Query Box */}
        <div className="rounded-12 bg-white/5 border border-white/10 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <SvgSearch size={16} className="stroke-[#D8FD49] shrink-0" />
            <AnimatePresence mode="wait">
              <motion.span
                key={scenario.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="text-sm font-medium text-white truncate"
              >
                {scenario.prompt}
              </motion.span>
            </AnimatePresence>
          </div>
          <span className="hidden sm:inline-flex shrink-0 rounded-full bg-[#343CED]/30 border border-[#5C64F6]/50 px-2.5 py-0.5 text-[11px] font-semibold text-white">
            {scenario.department}
          </span>
        </div>

        {/* Animated Neural Pipeline Connector Steps */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PIPELINE_STEPS.map((st, idx) => {
            const active = stepIdx >= idx;
            const current = stepIdx === idx;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={cn(
                  "relative rounded-12 border px-3 py-2 text-left transition-all cursor-pointer overflow-hidden",
                  current
                    ? "bg-[#343CED]/25 border-[#D8FD49]"
                    : active
                      ? "bg-[#1A1C33] border-[#343CED]/60"
                      : "bg-white/5 border-white/10 opacity-55"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-white">
                    {st.label}
                  </span>
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-[#D8FD49] shrink-0" />
                  )}
                </div>
                {current && (
                  <motion.div
                    layoutId="pipeline-active-bar"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#D8FD49]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Neural Connector Nodes + Grounded Synthesis */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Animated Retrieval Sources */}
          <div className="md:col-span-5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-white/55">
              <span>Permission-Filtered Sources</span>
              <span className="inline-flex items-center gap-1 text-[#D8FD49]">
                <SvgLock size={11} className="stroke-current" />
                ACL Safe
              </span>
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={scenario.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="flex flex-col gap-2"
              >
                {scenario.sources.map((src, i) => (
                  <motion.div
                    key={src.doc}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{
                      opacity: stepIdx >= 1 ? 1 : 0.45,
                      x: 0,
                    }}
                    transition={{ delay: i * 0.08 }}
                    className="rounded-12 bg-[#141421] border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-2 w-2 rounded-full bg-[#343CED] ring-2 ring-[#343CED]/40 shrink-0 animate-pulse" />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] font-bold text-[#D8FD49]">
                          {src.app}
                        </span>
                        <span className="text-xs text-white/85 truncate">
                          {src.doc}
                        </span>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-white/50 shrink-0">
                      {src.latency}
                    </span>
                  </motion.div>
                ))}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Grounded AI Output Card */}
          <div className="md:col-span-7 rounded-16 bg-gradient-to-br from-[#16182E] to-[#11111A] border border-[#343CED]/50 p-4 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D8FD49]">
                <SvgSparkle size={14} className="stroke-current" />
                Grounded AI Synthesis
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-mono text-white/80">
                <SvgCpu size={11} className="stroke-[#D8FD49]" />
                {scenario.modelRoute}
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.p
                key={scenario.id + String(stepIdx >= 3)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="text-sm text-white/92 leading-relaxed"
              >
                {stepIdx >= 3
                  ? scenario.answer
                  : stepIdx === 2
                    ? "Routing context chunks through precision model tier & pruning irrelevant tokens..."
                    : "Evaluating source ACLs and computing hybrid semantic + keyword rankings..."}
              </motion.p>
            </AnimatePresence>

            <div className="flex flex-col gap-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {scenario.citations.map((cite) => (
                  <span
                    key={cite}
                    className="inline-flex items-center gap-1 rounded-full bg-[#343CED]/25 border border-[#5C64F6]/45 px-2.5 py-0.5 text-[11px] font-medium text-white"
                  >
                    <SvgCheckCircle size={11} className="stroke-[#D8FD49]" />
                    {cite}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
                <span className="text-[11px] font-mono text-[#D8FD49]">
                  {scenario.tokensSaved}
                </span>
                {onLaunchPrompt && (
                  <button
                    type="button"
                    onClick={() => onLaunchPrompt(scenario.prompt)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#D8FD49] hover:bg-white text-[#0A0A0A] px-3 py-1 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <span>Try in Workspace</span>
                    <SvgArrowRight size={12} className="stroke-current" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
