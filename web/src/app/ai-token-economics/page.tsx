"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import GleanSiteShell from "@/components/marketing/GleanSiteShell";
import TokenEconomicsCalculator from "@/components/marketing/TokenEconomicsCalculator";
import InfographicShowcase from "@/components/marketing/InfographicShowcase";
import EtherParallaxRibbon from "@/components/marketing/EtherParallaxRibbon";
import TokenParallaxStory from "@/components/marketing/TokenParallaxStory";
import ParallaxLayer from "@/components/marketing/ParallaxLayer";
import { useUser } from "@/providers/UserProvider";
import {
  SvgArrowRight,
  SvgCheckCircle,
  SvgCpu,
  SvgNetworkGraph,
  SvgShield,
  SvgSparkle,
} from "@opal/icons";

const BENCHMARK_METRICS = [
  {
    value: "81%",
    label: "Lower token waste via pre-indexed hybrid context retrieval",
  },
  {
    value: "$0.44",
    label: "Modeled cost per resolved task vs $2.84 unrouted frontier baseline",
  },
  {
    value: "3.6x",
    label: "Higher useful output density (Token Yield) per million tokens",
  },
];

const ARCHITECTURE_PILLARS = [
  {
    tag: "Layer 01 · Retrieval",
    title: "Precision Context Injection, Not Prompt Stuffing",
    desc: "Instead of dumping 40k+ tokens of unranked documents into context windows, hybrid dense+lexical search extracts only ACL-authorized, high-signal snippets.",
    stat: "-76% input tokens",
  },
  {
    tag: "Layer 02 · Routing",
    title: "Multi-Model Cost & Latency Intelligence",
    desc: "Route quick lookups to fast low-cost models while escalating deep synthesis and multi-hop graph reasoning to frontier models automatically.",
    stat: "2.6x lower blended $/1M",
  },
  {
    tag: "Layer 03 · Harness",
    title: "Bounded Agent Execution Loops",
    desc: "Pre-computed entity resolution, Knowledge Graph schemas, and circuit-broken MCP tool invocations eliminate runaway recursive agent spend.",
    stat: "-32% retry overhead",
  },
];

export default function AiTokenEconomicsPage() {
  const { user } = useUser();
  const isAuthenticated = Boolean(
    user && user.is_active && !user.is_anonymous_user
  );

  return (
    <GleanSiteShell>
      {/* Atmospheric Ether Parallax Hero */}
      <section id="overview" className="relative overflow-hidden bg-[#0D1638] text-white border-b border-white/10 py-16 lg:py-24">
        <EtherParallaxRibbon variant="cobalt" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 flex flex-col gap-5"
          >
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
              <SvgSparkle size={13} className="stroke-current" />
              AI Token Economics
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.06]">
              Optimize every token for{" "}
              <span className="text-[#D8FD49]">enterprise outcome</span>, not
              raw chatter.
            </h1>

            <p className="text-lg text-white/85 leading-relaxed max-w-2xl">
              Seat-based pricing hides massive token leakage across ungrounded
              chats and runaway agents. Measure real Token Yield across
              retrieval, model routing, and agent execution.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#token-calculator"
                className="inline-flex items-center gap-2 rounded-full bg-[#D8FD49] hover:bg-white text-[#0A0A0A] px-6 py-3 text-sm font-bold transition-colors shadow-md"
              >
                <span>Launch ROI Simulator</span>
                <SvgArrowRight size={15} className="stroke-current" />
              </a>
              <Link
                href={isAuthenticated ? "/app" : "/auth/signup"}
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/12 hover:bg-white/20 backdrop-blur-md text-white px-6 py-3 text-sm font-semibold transition-colors"
              >
                <span>
                  {isAuthenticated ? "Open Live Workspace" : "Start Free Workspace"}
                </span>
              </Link>
            </div>
          </motion.div>

          {/* Editorial Human Photography + Telemetry Badge (Parallax) */}
          <ParallaxLayer yRange={[24, -26]} className="lg:col-span-5">
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <div className="relative rounded-20 overflow-hidden border border-[#CFC9B8] bg-white shadow-[0_24px_60px_-20px_rgba(10,10,10,0.22)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/team-collab-hero.jpg"
                alt="Enterprise engineering team analyzing AI workflows"
                className="w-full h-72 sm:h-80 object-cover"
              />
              <div className="p-5 bg-[#0A0A0A] text-white flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#D8FD49]">
                    FinOps Verified Impact
                  </span>
                  <span className="text-sm font-semibold">
                    High-precision retrieval cuts noisy prompt tokens before
                    inference even starts.
                  </span>
                </div>
                <span className="shrink-0 rounded-12 bg-[#343CED] px-3 py-2 text-center">
                  <span className="block text-lg font-bold leading-none font-mono">
                    4.2x
                  </span>
                  <span className="text-[10px] text-white/80">Yield</span>
                </span>
              </div>
            </div>
          </motion.div>
          </ParallaxLayer>
        </div>

        {/* Benchmark Metrics Row */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {BENCHMARK_METRICS.map((m) => (
            <div
              key={m.value}
              className="rounded-16 border border-white/20 bg-white/10 backdrop-blur-md p-6 flex flex-col gap-1 hover:border-[#D8FD49]/60 transition-colors"
            >
              <span className="text-3xl font-bold text-[#D8FD49] font-mono">
                {m.value}
              </span>
              <span className="text-sm text-white/85 font-medium">
                {m.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Floating Seam Chapter Bar */}
      <div className="relative z-20 px-4 -mt-6 -mb-5 flex justify-center">
        <nav
          aria-label="Token economics chapters"
          className="pointer-events-auto inline-flex flex-wrap items-center gap-1 rounded-full bg-white/90 backdrop-blur-xl border border-[#CFC9B8] px-2 py-1.5 shadow-[0_12px_32px_-12px_rgba(10,10,10,0.18)]"
        >
          {[
            { label: "Overview", href: "#overview" },
            { label: "Flow Infographic", href: "#infographic" },
            { label: "ROI Calculator", href: "#token-calculator" },
            { label: "Why Architecture Wins", href: "#levers" },
          ].map((chap, idx) => (
            <a
              key={chap.href}
              href={chap.href}
              className={
                idx === 1
                  ? "rounded-full px-3.5 py-1 text-xs font-semibold bg-[#343CED] text-white"
                  : "rounded-full px-3.5 py-1 text-xs font-semibold text-[#242422] hover:bg-[#F6F3EB] hover:text-[#343CED] transition-colors"
              }
            >
              {chap.label}
            </a>
          ))}
        </nav>
      </div>

      {/* Glean Scrollytelling Particle Cloud & Annual Budget Funnel */}
      <TokenParallaxStory compactCtaHref="#token-calculator" />

      {/* Animated Token Flow Infographic */}
      <section id="infographic" className="bg-[#FAF9F5] border-b border-[#E4E0D5] py-16">
        <ParallaxLayer yRange={[16, -16]} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <InfographicShowcase
            badge="Token Pipeline Infographic"
            title="See How Context Indexing Eliminates Raw Prompt Waste"
          />
        </ParallaxLayer>
      </section>

      {/* Interactive Calculator Band */}
      <section
        id="token-calculator"
        className="bg-white border-b border-[#E4E0D5] py-16 lg:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-[#343CED]">
              Interactive Cost &amp; Yield Simulation
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0A0A0A]">
              Compare generic frontier spend vs Qplus+ architecture.
            </h2>
            <p className="text-base text-[#4A4945]">
              Adjust your employee count, daily tasks, and architectural optimization
              levers below to model token efficiency across departments.
            </p>
          </div>

          <TokenEconomicsCalculator compact={false} />
        </div>
      </section>

      {/* Architectural Levers Deep Dive */}
      <section id="levers" className="bg-[#F6F3EB] border-b border-[#E4E0D5] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-[#343CED]">
              Why Architecture Wins
            </span>
            <h2 className="text-3xl font-bold text-[#0A0A0A]">
              Three technical levers behind lower cost-per-outcome.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ARCHITECTURE_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="rounded-16 border border-[#E4E0D5] bg-white p-6 flex flex-col justify-between gap-4 hover:border-[#343CED] transition-colors"
              >
                <div className="flex flex-col gap-3">
                  <span className="inline-flex w-fit rounded-full bg-[#ECEEFF] text-[#343CED] px-3 py-1 text-xs font-bold">
                    {pillar.tag}
                  </span>
                  <h3 className="text-xl font-bold text-[#0A0A0A]">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[#4A4945] leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#E4E0D5] flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#5C5A54]">
                    Benchmark Impact
                  </span>
                  <span className="rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3 py-0.5 text-xs font-bold font-mono">
                    {pillar.stat}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Human Leaders Impact Row */}
      <section className="bg-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-[#343CED]">
                Real Teams, Measurable Economics
              </span>
              <h2 className="text-3xl font-bold text-[#0A0A0A]">
                Designed for engineering, GTM, and operations leaders.
              </h2>
            </div>
            <Link
              href="/solutions"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#343CED] hover:underline"
            >
              <span>Explore team playbooks</span>
              <SvgArrowRight size={15} className="stroke-current" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                img: "/images/portrait-gtm.jpg",
                role: "VP of Enterprise GTM",
                quote:
                  "Instead of reps burning frontier model tokens pasting huge RFP PDFs, Qplus+ retrieves exact approved security answers in milliseconds.",
                metric: "68% lower inference spend across GTM workflows",
              },
              {
                img: "/images/portrait-ops.jpg",
                role: "Director of Workplace & IT Ops",
                quote:
                  "With ACL-scoped Knowledge Graph context and model auto-routing, employees get instant policy clarity without runaway agent loops.",
                metric: "44% IT & HR helpdesk ticket deflection",
              },
            ].map((story) => (
              <div
                key={story.role}
                className="rounded-20 border border-[#E4E0D5] bg-[#FAF9F5] overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch"
              >
                <div className="sm:col-span-5 h-60 sm:h-auto">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={story.img}
                    alt={story.role}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-2">
                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-2.5 py-0.5 text-[11px] font-bold">
                      {story.role}
                    </span>
                    <p className="text-sm text-[#242422] leading-relaxed font-medium">
                      &ldquo;{story.quote}&rdquo;
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#343CED]">
                    <SvgCheckCircle size={14} className="stroke-current" />
                    <span>{story.metric}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </GleanSiteShell>
  );
}
