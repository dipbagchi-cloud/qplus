"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import GleanSiteShell from "@/components/marketing/GleanSiteShell";
import TokenEconomicsCalculator from "@/components/marketing/TokenEconomicsCalculator";
import InfographicShowcase from "@/components/marketing/InfographicShowcase";
import EtherParallaxRibbon from "@/components/marketing/EtherParallaxRibbon";
import ParallaxLayer from "@/components/marketing/ParallaxLayer";
import { useUser } from "@/providers/UserProvider";
import {
  SvgArrowRight,
  SvgCheckCircle,
  SvgCpu,
  SvgNetworkGraph,
  SvgSparkle,
} from "@opal/icons";
import { cn } from "@opal/utils";

export interface SubpageFeature {
  title: string;
  description: string;
  tag: string;
}

export interface SubpageTabItem {
  id: string;
  label: string;
  heading: string;
  summary: string;
  highlights: string[];
  codeOrPromptTitle: string;
  codeOrPromptBody: string;
}

export interface GleanSubpageProps {
  badge: string;
  title: string;
  accentWord: string;
  subtitle: string;
  metrics: { value: string; label: string }[];
  features: SubpageFeature[];
  tabsSectionTitle: string;
  tabs: SubpageTabItem[];
  relatedLinks: { label: string; href: string; description: string }[];
  heroImage?: string;
  heroCaption?: string;
  heroMetric?: string;
  calculatorWorkload?: "lookup" | "balanced" | "agentic";
}

const TEAM_SPOTLIGHTS = [
  {
    img: "/images/portrait-engineering.jpg",
    role: "VP of Engineering",
    quote:
      "Engineers resolve production regressions faster because context from PRs, Jira, and incident threads surfaces in one grounded answer.",
    stat: "3.4x faster root-cause triage",
  },
  {
    img: "/images/portrait-gtm.jpg",
    role: "Head of Enterprise GTM",
    quote:
      "Reps walk into executive reviews with source-verified account briefs instead of manually digging across Slack and Salesforce.",
    stat: "68% lower AI token waste",
  },
  {
    img: "/images/portrait-ops.jpg",
    role: "Director of Workplace Ops",
    quote:
      "Every employee self-serves IT and policy answers scoped strictly by document permissions—zero stale docs, zero helpdesk backlog.",
    stat: "44% ticket deflection rate",
  },
];

export default function GleanSubpageTemplate({
  badge,
  title,
  accentWord,
  subtitle,
  metrics,
  features,
  tabsSectionTitle,
  tabs,
  relatedLinks,
  heroImage = "/images/team-collab-hero.jpg",
  heroCaption = "Permission-aware enterprise retrieval + auto-routed models",
  heroMetric = "81% Token Yield",
  calculatorWorkload = "balanced",
}: GleanSubpageProps) {
  const { user } = useUser();
  const [activeTabId, setActiveTabId] = useState(tabs[0]?.id ?? "");

  const isAuthenticated = Boolean(
    user && user.is_active && !user.is_anonymous_user
  );

  const currentTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  return (
    <GleanSiteShell>
      {/* Ether-Inspired Parallax Hero with Real Human Photography */}
      <section id="overview" className="relative overflow-hidden bg-[#0D1638] text-white border-b border-white/10 py-16 lg:py-22">
        <EtherParallaxRibbon variant="cobalt" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 flex flex-col gap-5"
            >
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                <span className="h-2 w-2 rounded-full bg-[#343CED]" />
                {badge}
              </span>
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08]">
                {title} <span className="text-[#D8FD49]">{accentWord}</span>
              </h1>
              <p className="text-lg text-white/85 leading-relaxed max-w-2xl">
                {subtitle}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={isAuthenticated ? "/app" : "/auth/signup"}
                  className="inline-flex items-center gap-2 rounded-full bg-[#D8FD49] hover:bg-white text-[#0A0A0A] px-6 py-3 text-sm font-bold transition-colors shadow-md"
                >
                  <span>
                    {isAuthenticated ? "Open Workspace" : "Get started"}
                  </span>
                  <SvgArrowRight size={15} className="stroke-current" />
                </Link>
                {!isAuthenticated && (
                  <Link
                    href="/auth/login"
                    className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/12 hover:bg-white/20 backdrop-blur-md text-white px-6 py-3 text-sm font-semibold transition-colors"
                  >
                    <span>Sign in</span>
                  </Link>
                )}
                <Link
                  href="/ai-token-economics"
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-3 text-sm font-semibold text-[#D8FD49] hover:bg-white/10 transition-colors"
                >
                  <span>See AI Token Economics</span>
                  <SvgArrowRight size={14} className="stroke-current" />
                </Link>
              </div>
            </motion.div>

            {/* Human Visual + Live AI Telemetry Frame (Parallax) */}
            <ParallaxLayer yRange={[24, -26]} className="lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              <div className="relative rounded-20 overflow-hidden border border-[#CFC9B8] bg-white shadow-[0_24px_60px_-20px_rgba(10,10,10,0.2)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={heroImage}
                  alt={badge}
                  className="w-full h-72 sm:h-80 object-cover object-top"
                />
                <div className="bg-[#0B0B10] text-white px-5 py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#D8FD49] animate-pulse shrink-0" />
                    <span className="text-xs font-medium text-white/85 truncate">
                      {heroCaption}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#343CED] text-white px-3 py-1 text-xs font-bold font-mono">
                    {heroMetric}
                  </span>
                </div>
              </div>
            </motion.div>
            </ParallaxLayer>
          </div>

          {/* Metrics strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {metrics.map((metric, i) => (
              <motion.div
                key={metric.label}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: i * 0.07 }}
                className="rounded-16 border border-white/20 bg-white/10 backdrop-blur-md p-6 flex flex-col gap-1 hover:border-[#D8FD49]/60 transition-colors"
              >
                <span className="text-3xl font-bold text-[#D8FD49] font-mono">
                  {metric.value}
                </span>
                <span className="text-sm font-medium text-white/85">
                  {metric.label}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Floating Seam Chapter Bar */}
      <div className="relative z-20 px-4 -mt-6 -mb-5 flex justify-center">
        <nav
          aria-label="Page sections"
          className="pointer-events-auto inline-flex flex-wrap items-center gap-1 rounded-full bg-white/90 backdrop-blur-xl border border-[#CFC9B8] px-2 py-1.5 shadow-[0_12px_32px_-12px_rgba(10,10,10,0.18)]"
        >
          {[
            { label: "Overview", href: "#overview" },
            { label: "Infographic", href: "#infographic" },
            { label: "Architecture", href: "#architecture" },
            { label: "Token Yield", href: "#token-yield" },
            { label: "Team Impact", href: "#teams" },
          ].map((chap, idx) => (
            <a
              key={chap.href}
              href={chap.href}
              className={cn(
                "rounded-full px-3.5 py-1 text-xs font-semibold transition-colors",
                idx === 1
                  ? "bg-[#343CED] text-white"
                  : "text-[#242422] hover:bg-[#F6F3EB] hover:text-[#343CED]"
              )}
            >
              {chap.label}
            </a>
          ))}
        </nav>
      </div>

      {/* Interactive SVG Infographic Pipeline */}
      <section id="infographic" className="bg-[#FAF9F5] border-b border-[#E4E0D5] py-16">
        <ParallaxLayer yRange={[16, -16]} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <InfographicShowcase />
        </ParallaxLayer>
      </section>

      {/* Interactive Deep-Dive Tabs (Glean Token Economics Editorial Style) */}
      {currentTab && (
        <section id="architecture" className="bg-white border-b border-[#E4E0D5] py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0A0A0A]">
                {tabsSectionTitle}
              </h2>
              <div
                role="tablist"
                className="inline-flex flex-wrap items-center rounded-full bg-[#F6F3EB] border border-[#E4E0D5] p-1 gap-1"
              >
                {tabs.map((tab) => {
                  const isActive = tab.id === currentTab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTabId(tab.id)}
                      className={cn(
                        "rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer",
                        isActive
                          ? "bg-[#343CED] text-white shadow-xs"
                          : "text-[#242422] hover:bg-white/70"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentTab.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-20 border border-[#E4E0D5] bg-[#FAF9F5] p-6 sm:p-8 items-center"
              >
                <div className="lg:col-span-6 flex flex-col gap-4">
                  <h3 className="text-2xl font-bold text-[#0A0A0A]">
                    {currentTab.heading}
                  </h3>
                  <p className="text-base text-[#4A4945] leading-relaxed">
                    {currentTab.summary}
                  </p>
                  <div className="flex flex-col gap-2.5 pt-1">
                    {currentTab.highlights.map((item) => (
                      <div key={item} className="flex items-start gap-2.5">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D8FD49] text-[#0A0A0A]">
                          <SvgCheckCircle size={13} className="stroke-current" />
                        </span>
                        <span className="text-sm font-medium text-[#242422]">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="rounded-16 bg-[#0B0B10] text-white p-6 border border-[#262632] flex flex-col gap-3 shadow-lg">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#D8FD49]">
                        <SvgSparkle size={14} className="stroke-current" />
                        {currentTab.codeOrPromptTitle}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-white/70">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#D8FD49] animate-pulse" />
                        Live Architecture
                      </span>
                    </div>
                    <p className="text-sm text-white/90 leading-relaxed whitespace-pre-line font-mono">
                      {currentTab.codeOrPromptBody}
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>
      )}

      {/* Dark Token Economics Telemetry Band (Inspired by glean.com/ai-token-economics) */}
      <section id="token-yield" className="bg-[#0A0A0A] text-white border-b border-white/10 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3 py-1 text-xs font-bold uppercase tracking-wider">
                <SvgCpu size={13} className="stroke-current" />
                Token Yield Economics
              </span>
              <h2 className="text-3xl font-bold">
                Built for maximum outcome density per token spent.
              </h2>
            </div>
            <Link
              href="/ai-token-economics"
              className="inline-flex items-center gap-2 rounded-full bg-white text-[#0A0A0A] hover:bg-[#D8FD49] px-5 py-2.5 text-sm font-semibold transition-colors w-fit"
            >
              <SvgNetworkGraph size={15} className="stroke-current" />
              <span>Full Economics Methodology</span>
            </Link>
          </div>

          <TokenEconomicsCalculator
            compact={true}
            defaultWorkload={calculatorWorkload}
          />
        </div>
      </section>

      {/* Feature Cards Grid */}
      <section className="bg-[#F6F3EB] border-b border-[#E4E0D5] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          {features.map((feat, idx) => (
            <motion.div
              key={feat.title}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: idx * 0.08 }}
              className="rounded-16 border border-[#E4E0D5] bg-white p-6 flex flex-col gap-3 hover:border-[#343CED] hover:shadow-[0_12px_30px_-14px_rgba(52,60,237,0.2)] transition-all"
            >
              <span className="inline-flex w-fit rounded-full bg-[#ECEEFF] text-[#343CED] px-2.5 py-0.5 text-xs font-bold">
                {feat.tag}
              </span>
              <h3 className="text-lg font-bold text-[#0A0A0A]">{feat.title}</h3>
              <p className="text-sm text-[#4A4945] leading-relaxed">
                {feat.description}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Real Human Team Spotlights */}
      <section id="teams" className="bg-white border-b border-[#E4E0D5] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#343CED]">
              Human Impact Across Functions
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0A0A0A]">
              How enterprise teams put grounded AI to work every day.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TEAM_SPOTLIGHTS.map((item) => (
              <div
                key={item.role}
                className="rounded-16 border border-[#E4E0D5] bg-[#FAF9F5] overflow-hidden flex flex-col"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.img}
                  alt={item.role}
                  className="w-full h-56 object-cover object-top"
                />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-2">
                    <span className="inline-flex w-fit rounded-full bg-[#D8FD49] text-[#0A0A0A] px-2.5 py-0.5 text-[11px] font-bold">
                      {item.role}
                    </span>
                    <p className="text-sm text-[#242422] leading-relaxed">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#343CED] font-mono">
                    {item.stat}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Related Subpages */}
      <section className="bg-[#FAF9F5] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
          <h2 className="text-xl font-bold text-[#0A0A0A]">
            Continue exploring
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {relatedLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href as never}
                className="group rounded-16 border border-[#E4E0D5] bg-white hover:bg-[#ECEEFF]/50 hover:border-[#343CED] p-5 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-base font-bold text-[#0A0A0A] group-hover:text-[#343CED]">
                    {item.label}
                  </span>
                  <span className="text-xs text-[#4A4945]">
                    {item.description}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#343CED]">
                  <span>View page</span>
                  <SvgArrowRight size={13} className="stroke-current" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </GleanSiteShell>
  );
}
