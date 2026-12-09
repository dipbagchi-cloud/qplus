"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { useMarketingScrollContainer } from "@/components/marketing/GleanSiteShell";
import { SvgArrowRight, SvgSparkle } from "@opal/icons";
import { cn } from "@opal/utils";

interface TokenParticle {
  id: number;
  x: number;
  y: number;
  size: number;
  color: string;
  depth: 1 | 2 | 3;
}

// Deterministic particle layout so SSR and hydration match identically
const TOKEN_PARTICLES: TokenParticle[] = Array.from({ length: 42 }, (_, i) => {
  const palette = ["#FF5A36", "#FB923C", "#F472B6", "#D8FD49", "#60A5FA"];
  const x = ((i * 37 + 13) % 94) + 3;
  const y = ((i * 53 + 7) % 88) + 6;
  const size = (i % 3) * 3 + 4;
  const depth = ((i % 3) + 1) as 1 | 2 | 3;
  return {
    id: i,
    x,
    y,
    size,
    color: palette[i % palette.length] ?? "#FF5A36",
    depth,
  };
});

const FLOATING_PROMPTS = [
  {
    text: "What is the company vision?",
    pos: "top-10 left-[6%] hidden lg:flex",
    speed: -55,
  },
  {
    text: "Where is the Q3 marketing plan?",
    pos: "top-6 right-[7%] hidden lg:flex",
    speed: 65,
  },
  {
    text: "Who owns this project doc?",
    pos: "top-[44%] left-[3%] hidden xl:flex",
    speed: -38,
  },
  {
    text: "What changed this week?",
    pos: "top-[38%] right-[4%] hidden lg:flex",
    speed: 48,
  },
  {
    text: "What did I miss in the team channel?",
    pos: "bottom-8 left-[3%] hidden 2xl:flex",
    speed: -44,
  },
];

/**
 * Glean AI Token Economics-inspired scrollytelling parallax band:
 * - Multi-depth floating token particles + prompt chips
 * - Split editorial card contrasting Raw LLM bloat vs q.core 81% savings
 * - Scroll-driven "This is your annual budget" funnel visualizer
 */
export default function TokenParallaxStory({
  compactCtaHref = "/ai-token-economics",
}: {
  compactCtaHref?: string;
}) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const containerRef = useMarketingScrollContainer();
  const [viewMode, setViewMode] = useState<"qcore" | "raw">("qcore");

  const { scrollYProgress } = useScroll({
    ...(containerRef ? { container: containerRef } : {}),
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  const slowY = useTransform(scrollYProgress, [0, 1], [35, -35]);
  const medY = useTransform(scrollYProgress, [0, 1], [65, -75]);
  const fastY = useTransform(scrollYProgress, [0, 1], [95, -110]);
  const cardY = useTransform(scrollYProgress, [0, 1], [28, -28]);
  const funnelScaleX = useTransform(scrollYProgress, [0.25, 0.85], [1, 0.32]);

  const depthYMap = {
    1: slowY,
    2: medY,
    3: fastY,
  };

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden bg-[#101013] text-white border-y border-white/10 py-24 lg:py-32"
    >
      {/* Multi-depth Parallax Particle Field */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {TOKEN_PARTICLES.map((dot) => (
          <motion.span
            key={dot.id}
            style={{
              left: `${dot.x}%`,
              top: `${dot.y}%`,
              width: dot.size,
              height: dot.size,
              backgroundColor: dot.color,
              y: depthYMap[dot.depth],
            }}
            className="absolute rounded-full opacity-75 blur-[0.3px] will-change-transform"
          />
        ))}
      </div>

      {/* Floating Parallax Question Prompt Chips */}
      {FLOATING_PROMPTS.map((chip) => (
        <ParallaxPromptChip
          key={chip.text}
          text={chip.text}
          className={chip.pos}
          progress={scrollYProgress}
          speed={chip.speed}
        />
      ))}

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-16 items-center">
        {/* Split Editorial Spotlight Card (Glean Tokenomics Signature) */}
        <motion.div
          style={{ y: cardY }}
          className="w-full max-w-4xl rounded-20 p-2 bg-white/10 border border-white/15 backdrop-blur-md shadow-[0_32px_80px_-20px_rgba(0,0,0,0.75)] will-change-transform"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 rounded-16 overflow-hidden bg-white">
            {/* Left Coral/Blue Gradient Headline Half */}
            <div
              className="md:col-span-6 p-8 sm:p-10 text-white flex flex-col justify-between gap-6"
              style={{
                background:
                  "radial-gradient(circle at 35% 100%, #343CED 0%, transparent 55%), radial-gradient(circle at 80% 35%, #E78B6B 0%, transparent 60%), linear-gradient(135deg, #D94E1F 0%, #6D4C7D 100%)",
              }}
            >
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-black/35 backdrop-blur-sm border border-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D8FD49]">
                <SvgSparkle size={12} className="stroke-current" />
                Tokenomics Reality Check
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.06]">
                Bad AI architecture ate your token budget.
              </h2>
            </div>

            {/* Right Clean Crisp Outcome Half */}
            <div className="md:col-span-6 p-8 sm:p-10 bg-white text-[#0A0A0A] flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-3">
                <p className="text-xl sm:text-2xl font-medium text-[#242422] leading-snug">
                  q.core Context Graph saved{" "}
                  <span className="font-bold text-[#343CED]">81%</span> on token
                  costs versus unindexed frontier runs.
                </p>
                <p className="text-sm text-[#5C5A54] leading-relaxed">
                  Instead of dumping entire wikis and threads into huge prompt
                  windows, q.core pre-indexes enterprise ACLs and routes only
                  high-signal context chunks.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={compactCtaHref as never}
                  className="inline-flex items-center gap-2 rounded-full bg-[#343CED] hover:bg-[#272EB8] text-white px-5 py-2.5 text-sm font-semibold transition-colors"
                >
                  <span>Explore Token Economics</span>
                  <SvgArrowRight size={14} className="stroke-current" />
                </Link>
                <a
                  href="#token-calculator"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#CFC9B8] px-4 py-2.5 text-xs font-semibold text-[#242422] hover:bg-[#F6F3EB] transition-colors"
                >
                  <span>Run ROI Calculator</span>
                </a>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Scroll-Driven "This is your annual budget" Compression Funnel */}
        <div className="w-full max-w-5xl flex flex-col gap-6 pt-4">
          <div className="flex items-center gap-4">
            <div className="flex-1 border-b border-dashed border-white/35" />
            <span className="shrink-0 rounded-full border border-white/20 bg-white/5 px-4 py-1 text-xs font-mono text-white/85">
              This is your annual budget
            </span>
            <div className="flex-1 border-b border-dashed border-white/35" />
          </div>

          <div className="rounded-20 border border-white/15 bg-white/[0.04] backdrop-blur-md p-6 sm:p-8 flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#D8FD49]">
                  Scroll-Linked Budget Compression
                </span>
                <h3 className="text-xl sm:text-2xl font-bold mt-1">
                  {viewMode === "qcore"
                    ? "q.core Context Routing compresses token waste by 4.2x"
                    : "Unindexed Agent Loops spray tokens across noise"}
                </h3>
              </div>

              <div className="inline-flex rounded-full bg-black/50 border border-white/15 p-1 gap-1 w-fit">
                <button
                  type="button"
                  onClick={() => setViewMode("qcore")}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer",
                    viewMode === "qcore"
                      ? "bg-[#343CED] text-white"
                      : "text-white/70 hover:text-white"
                  )}
                >
                  q.core Indexed (9.3k)
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("raw")}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer",
                    viewMode === "raw"
                      ? "bg-[#FF5A36] text-white"
                      : "text-white/70 hover:text-white"
                  )}
                >
                  Unindexed Raw (48.5k)
                </button>
              </div>
            </div>

            {/* Interactive Compression Funnel Bar */}
            <div className="relative h-20 rounded-16 bg-[#09090B] border border-white/10 flex items-center justify-center overflow-hidden px-4">
              <motion.div
                style={{
                  scaleX: viewMode === "qcore" ? funnelScaleX : 1,
                }}
                transition={{ duration: 0.35 }}
                className={cn(
                  "h-4 rounded-full w-full transition-colors duration-300",
                  viewMode === "qcore"
                    ? "bg-gradient-to-r from-[#343CED] via-[#7B83FF] to-[#D8FD49] shadow-[0_0_24px_rgba(216,253,73,0.45)]"
                    : "bg-gradient-to-r from-[#FF5A36] via-[#FB923C] to-[#EF4444] shadow-[0_0_24px_rgba(255,90,54,0.45)]"
                )}
              />
              <span className="absolute right-4 text-[11px] font-mono text-white/80 bg-black/70 px-2.5 py-1 rounded-full border border-white/10">
                {viewMode === "qcore"
                  ? "$0.58 / resolved task"
                  : "$2.98 / resolved task"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
              <div className="rounded-12 bg-white/5 border border-white/10 p-4">
                <span className="block text-2xl font-bold font-mono text-[#D8FD49]">
                  {viewMode === "qcore" ? "81%" : "0%"}
                </span>
                <span className="text-xs text-white/70">
                  Cost reduction per outcome
                </span>
              </div>
              <div className="rounded-12 bg-white/5 border border-white/10 p-4">
                <span className="block text-2xl font-bold font-mono text-[#93A3FF]">
                  {viewMode === "qcore" ? "9,300" : "48,500"}
                </span>
                <span className="text-xs text-white/70">
                  Tokens consumed per task
                </span>
              </div>
              <div className="rounded-12 bg-white/5 border border-white/10 p-4">
                <span className="block text-2xl font-bold font-mono text-white">
                  {viewMode === "qcore" ? "100%" : "Manual"}
                </span>
                <span className="text-xs text-white/70">
                  ACL &amp; citation grounding
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ParallaxPromptChip({
  text,
  className,
  progress,
  speed,
}: {
  text: string;
  className: string;
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
  speed: number;
}) {
  const y = useTransform(progress, [0, 1], [speed, -speed]);
  return (
    <motion.div
      style={{ y }}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute z-0 items-center rounded-full bg-[#24262D]/85 backdrop-blur-md border border-white/15 px-4 py-2 text-xs font-medium text-white/85 shadow-lg will-change-transform",
        className
      )}
    >
      {text}
    </motion.div>
  );
}
