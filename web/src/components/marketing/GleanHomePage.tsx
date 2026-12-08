"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import GleanSiteShell from "@/components/marketing/GleanSiteShell";
import AiLiveCanvas from "@/components/marketing/AiLiveCanvas";
import TokenEconomicsCalculator from "@/components/marketing/TokenEconomicsCalculator";
import EtherParallaxRibbon from "@/components/marketing/EtherParallaxRibbon";
import TokenParallaxStory from "@/components/marketing/TokenParallaxStory";
import ParallaxLayer from "@/components/marketing/ParallaxLayer";
import { useSettings } from "@/lib/settings/hooks";
import { useUser } from "@/providers/UserProvider";
import {
  SvgArrowRight,
  SvgBubbleText,
  SvgCheckCircle,
  SvgCpu,
  SvgFiles,
  SvgGlobe,
  SvgLock,
  SvgNetworkGraph,
  SvgSearch,
  SvgShield,
  SvgSparkle,
  SvgUsers,
  SvgWorkflow,
} from "@opal/icons";
import { cn } from "@opal/utils";
import { SvgOnyxLogo } from "@opal/logos";

type ProductPillarKey = "search" | "assistant" | "agents" | "context";
type TeamKey = "engineering" | "sales" | "support" | "people";

const QUICK_PROMPTS = [
  "Summarize Q4 architecture blockers from Jira and Slack",
  "Find our latest enterprise security and SOC 2 compliance policy",
  "Draft an onboarding plan for new backend engineers",
];

const PRODUCT_PILLARS: Record<
  ProductPillarKey,
  {
    label: string;
    eyebrow: string;
    title: string;
    description: string;
    bullets: string[];
    href: string;
    cta: string;
    previewTitle: string;
    previewQuery: string;
    previewAnswer: string;
    previewTags: string[];
  }
> = {
  search: {
    label: "Enterprise Search",
    eyebrow: "Hybrid Semantic + Lexical Search",
    title: "Find the exact answer across every connected app in seconds.",
    description:
      "Search Slack threads, Google Drive docs, Confluence wikis, Jira tickets, GitHub PRs, and Salesforce records together—with live permission enforcement.",
    bullets: [
      "Hybrid vector + keyword ranking with contextual snippets",
      "Document-level & group-level ACL enforcement",
      "Instant source filtering by app, tag, owner, or date",
    ],
    href: "/search",
    cta: "Explore Enterprise Search",
    previewTitle: "Enterprise Search · 100+ Connectors",
    previewQuery: "Who approved the Q4 checkout latency mitigation plan?",
    previewAnswer:
      "Approved by Platform Eng & SRE in Confluence RFC-118 and tracked under Jira ENG-904 with rollout completed Nov 14.",
    previewTags: ["Confluence", "Jira", "Slack", "ACL Verified"],
  },
  assistant: {
    label: "AI Assistant",
    eyebrow: "Grounded Multi-Model Chat",
    title: "An AI partner that reasons over your company's live knowledge.",
    description:
      "Ask complex questions, compare multiple frontier models side by side, trigger Deep Research, and trace every claim back to cited internal documents.",
    bullets: [
      "Clickable inline citations pinned to source documents",
      "Deep Research & multi-model comparison workflows",
      "Custom personas, prompts, and file upload intelligence",
    ],
    href: "/assistant",
    cta: "Explore AI Assistant",
    previewTitle: "Grounded Assistant · Deep Research",
    previewQuery: "Synthesize customer feedback from Q3 enterprise renewals",
    previewAnswer:
      "Three recurring themes surfaced across 42 Zendesk escalations and Salesforce call notes: SSO group sync (38%), API latency SLAs (29%), and audit exports (21%).",
    previewTags: ["Salesforce", "Zendesk", "Citations", "Multi-Model"],
  },
  agents: {
    label: "Autonomous Agents",
    eyebrow: "Agents & MCP Actions",
    title: "Automate cross-system workflows with human-in-the-loop control.",
    description:
      "Build specialized agents powered by knowledge sets, custom instructions, OpenAPI tools, and Model Context Protocol (MCP) servers.",
    bullets: [
      "Visual Agent Builder with custom tools & system prompts",
      "Native MCP servers and OpenAPI action connectors",
      "Scoped execution respecting user & group permissions",
    ],
    href: "/agents-overview",
    cta: "Explore Agents & MCP",
    previewTitle: "Agent Builder · MCP & OpenAPI Actions",
    previewQuery: "Triage new P1 support escalations & draft Jira RCA",
    previewAnswer:
      "Agent correlated Zendesk #48211 with recent GitHub commit 91a7f2, created draft Jira ticket ENG-1042, and posted summary to #oncall-triage.",
    previewTags: ["GitHub", "Jira Action", "MCP Tool", "Automated"],
  },
  context: {
    label: "Work Graph",
    eyebrow: "Knowledge Graph & Enterprise Context",
    title: "Turn fragmented files into connected organizational intelligence.",
    description:
      "Map entities, relationships, Document Sets, and organizational context so AI understands people, projects, customers, and dependencies.",
    bullets: [
      "Structured Knowledge Graph entity & relation schema",
      "Curated Document Sets per department or workflow",
      "Incremental indexing pipelines with live provenance",
    ],
    href: "/platform",
    cta: "Explore Platform Context",
    previewTitle: "Work Graph · Entities & Relations",
    previewQuery: "Map dependencies for Project Helios launch",
    previewAnswer:
      "Project Helios links 14 engineering specs, 3 security reviews, and 6 customer design partners across Engineering, Legal, and GTM teams.",
    previewTags: ["Knowledge Graph", "Entities", "Document Sets"],
  },
};

const TEAM_SOLUTIONS: Record<
  TeamKey,
  {
    label: string;
    headline: string;
    summary: string;
    outcomes: string[];
    image: string;
    personRole: string;
    stat: string;
  }
> = {
  engineering: {
    label: "Engineering",
    headline: "Ship faster with instant context across PRs, RFCs, and incidents.",
    summary:
      "Eliminate shoulder-tapping by indexing GitHub, Jira, Linear, Confluence, and Slack incident channels into one instant engineering brain.",
    outcomes: [
      "Cut onboarding time for new engineers in half",
      "Trace production incidents to recent PRs and runbooks",
      "Surface architectural decisions with verified links",
    ],
    image: "/images/portrait-engineering.jpg",
    personRole: "VP of Engineering",
    stat: "3.4x faster root-cause analysis",
  },
  sales: {
    label: "Sales & GTM",
    headline: "Walk into every customer call with full account intelligence.",
    summary:
      "Synthesize Salesforce notes, call transcripts, product roadmaps, and competitive battlecards in seconds before every pitch.",
    outcomes: [
      "Auto-generate account briefs before executive meetings",
      "Answer RFP and security questionnaires accurately",
      "Track deal blockers across Slack and CRM records",
    ],
    image: "/images/portrait-gtm.jpg",
    personRole: "Head of Enterprise GTM",
    stat: "68% less prep time per enterprise deal",
  },
  support: {
    label: "Customer Support",
    headline: "Resolve complex tickets first time with verified fixes.",
    summary:
      "Connect Zendesk, engineering bugs, release notes, and internal troubleshooting guides to surface root causes immediately.",
    outcomes: [
      "Reduce escalations to engineering teams",
      "Draft grounded, empathetic customer replies in one click",
      "Detect recurring issue patterns across tickets",
    ],
    image: "/images/team-collab-hero.jpg",
    personRole: "Enterprise Support Lead",
    stat: "41% fewer engineering escalations",
  },
  people: {
    label: "People & Ops",
    headline: "Give every employee instant self-serve answers 24/7.",
    summary:
      "Empower employees to find HR policies, IT guides, benefits info, and onboarding checklists without waiting in helpdesk queues.",
    outcomes: [
      "Automate IT & HR Tier-1 ticket deflection",
      "Keep answers strictly scoped to current policy docs",
      "Support regional & department-specific permissions",
    ],
    image: "/images/portrait-ops.jpg",
    personRole: "Director of Workplace Ops",
    stat: "44% helpdesk ticket deflection",
  },
};

const CONNECTORS = [
  "Slack",
  "Google Drive",
  "Jira",
  "GitHub",
  "Confluence",
  "Notion",
  "Salesforce",
  "SharePoint",
  "Linear",
  "Zendesk",
  "Gmail",
  "Web & Docs",
];

export default function GleanHomePage() {
  const router = useRouter();
  const settings = useSettings();
  const { user } = useUser();
  const [heroQuery, setHeroQuery] = useState("");
  const [activePillar, setActivePillar] = useState<ProductPillarKey>("search");
  const [activeTeam, setActiveTeam] = useState<TeamKey>("engineering");

  const isAuthenticated = Boolean(
    user && user.is_active && !user.is_anonymous_user
  );

  const handleLaunchQuery = (promptText: string) => {
    const trimmed = promptText.trim();
    const target = trimmed
      ? `/app?user-prompt=${encodeURIComponent(trimmed)}`
      : "/app";
    if (isAuthenticated) {
      router.push(target as never);
    } else {
      router.push(`/auth/login?next=${encodeURIComponent(target)}` as never);
    }
  };

  const currentPillar = PRODUCT_PILLARS[activePillar];
  const currentTeam = TEAM_SOLUTIONS[activeTeam];

  return (
    <GleanSiteShell>
      {/* 1. ETHER.DEV-INSPIRED PARALLAX HERO + INTERACTIVE AI ORCHESTRATOR */}
      <section className="relative overflow-hidden bg-[#0D1638] text-white border-b border-white/10">
        <EtherParallaxRibbon variant="cobalt" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24 flex flex-col gap-14">
          {/* Top Centered Kinetic Copy + Omnibox */}
          <ParallaxLayer yRange={[0, -34]}>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-4xl mx-auto text-center flex flex-col items-center gap-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 backdrop-blur-md px-4 py-1.5 text-xs font-semibold text-white shadow-xs">
              <SvgOnyxLogo size={16} variant="dark" />
              <span>{settings.appName} · The AI Operating System Enterprises Run On</span>
            </div>

            <h1 className="text-4xl sm:text-6xl lg:text-[64px] font-bold tracking-tight text-white leading-[1.04] drop-shadow-sm">
              Work AI that{" "}
              <span className="relative inline-block text-[#D8FD49]">
                actually works
                <span
                  aria-hidden="true"
                  className="absolute left-0 -bottom-1 w-full h-1.5 bg-[#D8FD49]/75 rounded-full"
                />
              </span>{" "}
              for your people.
            </h1>

            <p className="text-lg sm:text-xl text-white/85 max-w-2xl leading-relaxed">
              {settings.appName} connects all your company knowledge, tools, and
              teams—delivering permission-aware search, grounded AI synthesis,
              and high Token Yield automation.
            </p>

            {/* Interactive Omnibox */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLaunchQuery(heroQuery);
              }}
              className="w-full max-w-2xl mt-1 flex flex-col items-center gap-3"
            >
              <div className="w-full flex items-center gap-2 bg-white border-2 border-[#0A0A0A] focus-within:border-[#343CED] rounded-full p-2 pl-5 shadow-[0_14px_35px_-12px_rgba(52,60,237,0.22)] transition-colors">
                <SvgSearch
                  size={18}
                  className="stroke-[#5C5A54] shrink-0"
                />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Ask anything across Slack, Jira, Drive, GitHub..."
                  className="flex-1 bg-transparent text-sm sm:text-base text-[#0A0A0A] placeholder:text-[#8A877E] outline-none min-w-0"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#343CED] hover:bg-[#272EB8] text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <span>{isAuthenticated ? "Ask AI" : "Try in Workspace"}</span>
                  <SvgArrowRight size={15} className="stroke-current" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleLaunchQuery(prompt)}
                    className="text-xs font-medium text-white/90 bg-white/12 hover:bg-[#D8FD49] hover:text-[#0A0A0A] border border-white/20 rounded-full px-3.5 py-1.5 backdrop-blur-md transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </form>

            {/* Primary CTA Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {isAuthenticated ? (
                <Link
                  href="/app"
                  className="inline-flex items-center gap-2 rounded-full bg-[#D8FD49] hover:bg-white text-[#0A0A0A] px-7 py-3.5 text-sm font-bold shadow-md transition-colors"
                >
                  <span>Open Workspace</span>
                  <SvgArrowRight size={16} className="stroke-current" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/auth/signup"
                    className="inline-flex items-center gap-2 rounded-full bg-[#D8FD49] hover:bg-white text-[#0A0A0A] px-7 py-3.5 text-sm font-bold shadow-md transition-colors"
                  >
                    <span>Get started</span>
                    <SvgArrowRight size={16} className="stroke-current" />
                  </Link>
                  <Link
                    href="/auth/login"
                    className="inline-flex items-center gap-2 rounded-full bg-white/12 hover:bg-white/20 text-white border border-white/30 backdrop-blur-md px-7 py-3.5 text-sm font-semibold transition-colors"
                  >
                    <span>Sign in</span>
                  </Link>
                </>
              )}
              <Link
                href="/ai-token-economics"
                className="inline-flex items-center gap-1.5 rounded-full px-5 py-3.5 text-sm font-semibold text-[#D8FD49] hover:bg-white/10 transition-colors"
              >
                <span>Explore AI Token Economics</span>
                <SvgArrowRight size={15} className="stroke-current" />
              </Link>
            </div>
          </motion.div>
          </ParallaxLayer>

          {/* 1B. LIVELY PARALLAX SPLIT SHOWCASE: REAL HUMAN TEAM PHOTO + LIVE ANIMATED AI ORCHESTRATOR */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Real Editorial Team Collaboration Card */}
            <ParallaxLayer yRange={[24, -26]} className="lg:col-span-5 flex">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12 }}
              className="w-full relative rounded-20 overflow-hidden border border-white/20 bg-white shadow-[0_28px_70px_-20px_rgba(0,0,0,0.45)] flex flex-col"
            >
              <div className="relative flex-1 min-h-[260px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/team-collab-hero.jpg"
                  alt="Product and engineering team collaborating with Qplus+ Work AI"
                  className="w-full h-full object-cover"
                />
                {/* Floating Animated Telemetry Chip */}
                <motion.div
                  animate={{ y: [0, -4, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute top-4 left-4 rounded-full bg-[#0A0A0A]/85 backdrop-blur-md text-white px-3.5 py-1.5 text-xs font-semibold flex items-center gap-2 border border-white/15"
                >
                  <span className="h-2 w-2 rounded-full bg-[#D8FD49] animate-pulse" />
                  <span>Built for Real Teams · Zero Hallucinations</span>
                </motion.div>
              </div>
              <div className="p-5 bg-white border-t border-[#E4E0D5] flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-[#0A0A0A]">
                    From fragmented apps to instant alignment
                  </span>
                  <span className="text-xs text-[#5C5A54]">
                    Every answer links back to live permissions &amp; people
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3 py-1 text-xs font-bold font-mono">
                  81% Token Yield
                </span>
              </div>
            </motion.div>
            </ParallaxLayer>

            {/* Live Interactive Animated AI Orchestrator */}
            <ParallaxLayer yRange={[-12, 22]} className="lg:col-span-7 flex">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="w-full"
            >
              <AiLiveCanvas onLaunchPrompt={handleLaunchQuery} />
            </motion.div>
            </ParallaxLayer>
          </div>
        </div>
      </section>

      {/* 2. TRUST / ECOSYSTEM BAR */}
      <section className="bg-white border-b border-[#E4E0D5] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center gap-5">
          <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#5C5A54] text-center">
            Built for teams connecting their entire workplace ecosystem
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-4 w-full max-w-4xl items-center text-center">
            {[
              "Slack",
              "GitHub",
              "Jira",
              "Google Drive",
              "Confluence",
              "Salesforce",
            ].map((brand) => (
              <div
                key={brand}
                className="py-2.5 px-3 rounded-12 bg-[#FAF9F5] border border-[#E4E0D5] hover:border-[#343CED] text-sm font-bold text-[#242422] tracking-tight transition-colors"
              >
                {brand}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE PRODUCT PILLARS (Glean Signature Switcher) */}
      <section className="bg-[#F6F3EB] py-16 lg:py-24 border-b border-[#E4E0D5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <div className="flex flex-col items-center text-center gap-4">
            <span className="inline-flex items-center rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3 py-1 text-xs font-bold uppercase tracking-wider">
              One Unified Platform
            </span>
            <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#0A0A0A] max-w-3xl">
              Everything your teams need to search, synthesize, and automate.
            </h2>

            {/* Segmented Pill Tabs */}
            <div
              role="tablist"
              aria-label="Product pillars"
              className="inline-flex flex-wrap justify-center items-center rounded-full bg-[#EFEBE0] border border-[#CFC9B8] p-1.5 gap-1 mt-2"
            >
              {(Object.keys(PRODUCT_PILLARS) as ProductPillarKey[]).map(
                (key) => {
                  const isActive = activePillar === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActivePillar(key)}
                      className={cn(
                        "px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer",
                        isActive
                          ? "bg-[#343CED] text-white shadow-sm"
                          : "text-[#242422] hover:bg-white/70"
                      )}
                    >
                      {PRODUCT_PILLARS[key].label}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* Interactive Detail Panel */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activePillar}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-20 bg-white border border-[#E4E0D5] p-6 sm:p-10 shadow-[0_20px_50px_-24px_rgba(10,10,10,0.12)]"
            >
              <div className="lg:col-span-6 flex flex-col gap-5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#343CED]">
                  {currentPillar.eyebrow}
                </span>
                <h3 className="text-2xl sm:text-3xl font-bold text-[#0A0A0A] leading-tight">
                  {currentPillar.title}
                </h3>
                <p className="text-base text-[#4A4945] leading-relaxed">
                  {currentPillar.description}
                </p>

                <div className="flex flex-col gap-3 pt-1">
                  {currentPillar.bullets.map((bullet) => (
                    <div key={bullet} className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D8FD49] text-[#0A0A0A]">
                        <SvgCheckCircle size={13} className="stroke-current" />
                      </span>
                      <span className="text-sm font-medium text-[#242422]">
                        {bullet}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2">
                  <Link
                    href={currentPillar.href as never}
                    className="inline-flex items-center gap-2 rounded-full bg-[#343CED] hover:bg-[#272EB8] text-white px-5 py-2.5 text-sm font-semibold transition-colors"
                  >
                    <span>{currentPillar.cta}</span>
                    <SvgArrowRight size={15} className="stroke-current" />
                  </Link>
                </div>
              </div>

              {/* Dark Glean Workspace Preview Card */}
              <div className="lg:col-span-6">
                <div className="rounded-16 bg-[#0D0D12] text-white p-6 border border-[#26262E] flex flex-col gap-5 shadow-xl">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      <SvgOnyxLogo size={20} variant="dark" />
                      <span className="text-xs font-semibold text-white/80">
                        {currentPillar.previewTitle}
                      </span>
                    </div>
                    <span className="rounded-full bg-[#D8FD49] text-[#0A0A0A] px-2.5 py-0.5 text-[11px] font-bold">
                      Live ACL Enforced
                    </span>
                  </div>

                  <div className="rounded-12 bg-white/5 border border-white/10 p-4 flex items-center gap-3">
                    <SvgSearch
                      size={16}
                      className="stroke-[#D8FD49] shrink-0"
                    />
                    <span className="text-sm font-medium text-white">
                      {currentPillar.previewQuery}
                    </span>
                  </div>

                  <div className="rounded-12 bg-[#161622] border border-[#343CED]/40 p-4 flex flex-col gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#D8FD49]">
                      <SvgSparkle size={14} className="stroke-current" />
                      <span>Grounded Response</span>
                    </div>
                    <p className="text-sm text-white/90 leading-relaxed">
                      {currentPillar.previewAnswer}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {currentPillar.previewTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-xs font-medium text-white/85"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 4. CORE CAPABILITY BENTO GRID */}
      <section className="bg-white py-16 lg:py-20 border-b border-[#E4E0D5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-[#343CED]">
                Core Capabilities
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-[#0A0A0A]">
                Purpose-built AI for every workflow.
              </h2>
            </div>
            <Link
              href="/platform"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#343CED] hover:underline"
            >
              <span>See full platform architecture</span>
              <SvgArrowRight size={15} className="stroke-current" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: SvgSearch,
                title: "Enterprise Search",
                desc: "Sub-second hybrid search across docs, chats, tickets, and code with strict document permissions.",
                href: "/search",
                accent: "bg-[#ECEEFF] text-[#343CED]",
              },
              {
                icon: SvgBubbleText,
                title: "AI Assistant",
                desc: "Conversational synthesis, deep research, and file analysis backed by verifiable inline citations.",
                href: "/assistant",
                accent: "bg-[#D8FD49] text-[#0A0A0A]",
              },
              {
                icon: SvgWorkflow,
                title: "Autonomous Agents",
                desc: "Create custom agents with MCP & OpenAPI tools to automate recurring research and triage.",
                href: "/agents-overview",
                accent: "bg-[#ECEEFF] text-[#343CED]",
              },
            ].map((card, i) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: i * 0.08 }}
                >
                  <Link
                    href={card.href as never}
                    className="group h-full rounded-16 border border-[#E4E0D5] bg-[#FAF9F5] hover:bg-white p-7 flex flex-col justify-between gap-6 hover:border-[#343CED] hover:shadow-[0_14px_35px_-14px_rgba(52,60,237,0.2)] transition-all"
                  >
                    <div className="flex flex-col gap-4">
                      <span
                        className={cn(
                          "inline-flex h-11 w-11 items-center justify-center rounded-12",
                          card.accent
                        )}
                      >
                        <Icon size={20} className="stroke-current" />
                      </span>
                      <h3 className="text-xl font-bold text-[#0A0A0A]">
                        {card.title}
                      </h3>
                      <p className="text-sm text-[#4A4945] leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#343CED]">
                      <span>Learn more</span>
                      <SvgArrowRight
                        size={15}
                        className="stroke-current group-hover:translate-x-1 transition-transform"
                      />
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. SOLUTIONS BY TEAM WITH REAL HUMAN LEADERS */}
      <section className="bg-[#F6F3EB] py-16 lg:py-20 border-b border-[#E4E0D5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-[#343CED]">
              Solutions by Team
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0A0A0A]">
              Tailored impact across every department.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-20 overflow-hidden border border-[#E4E0D5] bg-white shadow-sm">
            {/* Left Team Rail */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E4E0D5] flex flex-col divide-y divide-[#E4E0D5]">
              {(Object.keys(TEAM_SOLUTIONS) as TeamKey[]).map((key) => {
                const isSelected = activeTeam === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTeam(key)}
                    className={cn(
                      "px-6 py-5 text-left flex items-center justify-between transition-colors cursor-pointer",
                      isSelected
                        ? "bg-[#ECEEFF] text-[#343CED] border-l-4 border-l-[#343CED] font-bold"
                        : "bg-white text-[#242422] hover:bg-[#FAF9F5] font-medium"
                    )}
                  >
                    <span>{TEAM_SOLUTIONS[key].label}</span>
                    <SvgArrowRight size={15} className="stroke-current" />
                  </button>
                );
              })}
            </div>

            {/* Right Team Detail + Human Portrait */}
            <div className="lg:col-span-8 p-7 sm:p-10 bg-[#FAF9F5]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTeam}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
                >
                  <div className="md:col-span-7 flex flex-col justify-between gap-5">
                    <div className="flex flex-col gap-3">
                      <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3 py-1 text-xs font-bold">
                        <SvgUsers size={13} className="stroke-current" />
                        {currentTeam.label}
                      </span>
                      <h3 className="text-2xl font-bold text-[#0A0A0A]">
                        {currentTeam.headline}
                      </h3>
                      <p className="text-sm sm:text-base text-[#4A4945] leading-relaxed">
                        {currentTeam.summary}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2">
                      {currentTeam.outcomes.map((outcome) => (
                        <div
                          key={outcome}
                          className="rounded-12 bg-white border border-[#E4E0D5] px-3.5 py-2.5 text-sm font-medium text-[#0A0A0A] flex items-center gap-2"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-[#343CED] shrink-0" />
                          <span>{outcome}</span>
                        </div>
                      ))}
                    </div>

                    <div>
                      <Link
                        href="/solutions"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-[#343CED] hover:underline"
                      >
                        <span>Explore all team solutions</span>
                        <SvgArrowRight size={15} className="stroke-current" />
                      </Link>
                    </div>
                  </div>

                  {/* Portrait Card */}
                  <div className="md:col-span-5">
                    <div className="rounded-16 overflow-hidden border border-[#CFC9B8] bg-white shadow-md">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={currentTeam.image}
                        alt={currentTeam.personRole}
                        className="w-full h-64 object-cover object-top"
                      />
                      <div className="p-3.5 bg-[#0A0A0A] text-white flex flex-col gap-0.5">
                        <span className="text-[11px] font-bold text-[#D8FD49]">
                          {currentTeam.personRole}
                        </span>
                        <span className="text-xs font-semibold text-white/90 font-mono">
                          {currentTeam.stat}
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* 5B. GLEAN TOKENOMICS SCROLLYTELLING PARALLAX STORY */}
      <TokenParallaxStory compactCtaHref="/ai-token-economics" />

      {/* 6. INTERACTIVE AI TOKEN ECONOMICS PREVIEW */}
      <section id="token-calculator" className="bg-white py-16 lg:py-20 border-b border-[#E4E0D5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-[#343CED]">
                AI Token Economics
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-[#0A0A0A]">
                Lower cost per outcome—right out of the box.
              </h2>
            </div>
            <Link
              href="/ai-token-economics"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#343CED] hover:underline"
            >
              <span>Open Full Token Economics Report</span>
              <SvgArrowRight size={15} className="stroke-current" />
            </Link>
          </div>

          <TokenEconomicsCalculator compact={true} />
        </div>
      </section>

      {/* 7. CONNECTORS & ENTERPRISE CONTEXT */}
      <section className="bg-[#FAF9F5] py-16 border-b border-[#E4E0D5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#ECEEFF] text-[#343CED] px-3 py-1 text-xs font-bold uppercase tracking-wider">
              <SvgGlobe size={13} className="stroke-current" />
              Integrations
            </span>
            <h2 className="text-3xl font-bold text-[#0A0A0A]">
              Connects to all your company data out of the box.
            </h2>
            <p className="text-base text-[#4A4945] leading-relaxed">
              Index knowledge from cloud drives, issue trackers, chat tools,
              wikis, and CRMs with incremental syncing and fine-grained document
              permissions.
            </p>
            <div className="pt-2">
              <Link
                href="/platform"
                className="inline-flex items-center gap-2 rounded-full border border-[#CFC9B8] bg-white hover:bg-[#EFEBE0] px-5 py-2.5 text-sm font-semibold text-[#0A0A0A] transition-colors"
              >
                <span>View Connectors &amp; Architecture</span>
                <SvgArrowRight size={15} className="stroke-current" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {CONNECTORS.map((connector, i) => (
              <motion.div
                key={connector}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.25, delay: i * 0.03 }}
                className="rounded-12 border border-[#E4E0D5] bg-white hover:border-[#343CED] px-4 py-3.5 flex items-center gap-2.5 text-sm font-semibold text-[#0A0A0A] transition-colors"
              >
                <span className="h-2 w-2 rounded-full bg-[#343CED] shrink-0" />
                <span className="truncate">{connector}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. SECURITY & GOVERNANCE DARK BAND */}
      <section className="bg-[#0A0A0A] text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-3 max-w-2xl">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3 py-1 text-xs font-bold uppercase tracking-wider">
                <SvgShield size={13} className="stroke-current" />
                Enterprise Security
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold">
                Security-first by architecture, not an afterthought.
              </h2>
            </div>
            <Link
              href="/security"
              className="inline-flex items-center gap-2 rounded-full bg-white text-[#0A0A0A] hover:bg-[#D8FD49] px-5 py-2.5 text-sm font-semibold transition-colors w-fit"
            >
              <span>Security &amp; Governance</span>
              <SvgArrowRight size={15} className="stroke-current" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: SvgLock,
                title: "Strict Permission Enforcement",
                desc: "Every search and AI response mirrors live source ACLs—users only see answers from documents they are authorized to access.",
              },
              {
                icon: SvgCpu,
                title: "Model Hub & Zero Training",
                desc: "Route across cloud or self-hosted models with encrypted credentials and tenant-level access controls.",
              },
              {
                icon: SvgFiles,
                title: "Auditability & RBAC",
                desc: "Full admin visibility into user groups, service accounts, token rate limits, and query history.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-16 border border-white/15 bg-white/5 p-6 flex flex-col gap-3"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-12 bg-[#343CED] text-white">
                    <Icon size={18} className="stroke-current" />
                  </span>
                  <h3 className="text-lg font-bold">{item.title}</h3>
                  <p className="text-sm text-white/75 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. FINAL ELECTRIC BLUE CTA BAND */}
      <section className="bg-[#343CED] text-white py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center gap-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
            <SvgNetworkGraph size={14} className="stroke-current" />
            Ready to launch
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight">
            Bring Work AI to your team today.
          </h2>
          <p className="text-base sm:text-lg text-white/85 max-w-xl">
            Sign in to your workspace or create an account to start searching,
            chatting, and building agents across your company knowledge.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href={isAuthenticated ? "/app" : "/auth/signup"}
              className="inline-flex items-center gap-2 rounded-full bg-[#D8FD49] hover:bg-white text-[#0A0A0A] px-7 py-3.5 text-sm font-bold transition-colors"
            >
              <span>{isAuthenticated ? "Open Workspace" : "Get started"}</span>
              <SvgArrowRight size={16} className="stroke-current" />
            </Link>
            {!isAuthenticated && (
              <Link
                href="/auth/login"
                className="inline-flex items-center gap-2 rounded-full border border-white/40 hover:bg-white/10 text-white px-7 py-3.5 text-sm font-semibold transition-colors"
              >
                <span>Sign in</span>
              </Link>
            )}
          </div>
        </div>
      </section>
    </GleanSiteShell>
  );
}
