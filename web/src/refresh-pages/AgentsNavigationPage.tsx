"use client";

import { useMemo, useState, useRef } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Bot, Sparkles, Zap } from "lucide-react";
import AgentCard from "@/sections/agents/AgentCard";
import { useUser } from "@/providers/UserProvider";
import { checkUserOwnsAgent } from "@/lib/agents/utils";
import { useAgents } from "@/lib/agents/hooks";
import { MinimalAgent } from "@/lib/agents/types";
import Text from "@/refresh-components/texts/Text";
import { SettingsLayouts } from "@opal/layouts";
import TextSeparator from "@/refresh-components/TextSeparator";
import { Button, InputTypeIn, Tabs } from "@opal/components";
import { SvgOnyxOctagon, SvgPlus } from "@opal/icons";
import useOnMount from "@/hooks/useOnMount";
import { useAgentsFilters } from "@/sections/agents/AgentsFilters";

interface AgentsSectionProps {
  title: string;
  description?: string;
  agents: MinimalAgent[];
}

function AgentsSection({ title, description, agents }: AgentsSectionProps) {
  if (agents.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Text as="p" headingH3>
          {title}
        </Text>
        <Text as="p" secondaryBody text03>
          {description}
        </Text>
      </div>
      <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-2">
        {agents
          .sort((a, b) => b.id - a.id)
          .map((agent) => (
            <AgentCard key={agent.id} agent={agent} />
          ))}
      </div>
    </div>
  );
}

export default function AgentsNavigationPage() {
  const { agents } = useAgents();
  const { user } = useUser();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "your">("all");
  const searchInputRef = useRef<HTMLInputElement>(null);

  useOnMount(() => {
    searchInputRef.current?.focus();
  });

  const nonBuiltinAgents = useMemo(
    () => agents.filter((a) => !a.builtin_persona),
    [agents]
  );

  const { filtered: agentsFilteredByFilters, filterBar } =
    useAgentsFilters(nonBuiltinAgents);

  const memoizedCurrentlyVisibleAgents = useMemo(() => {
    return agentsFilteredByFilters.filter((agent) => {
      const nameMatches = agent.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const labelMatches = agent.labels?.some((label) =>
        label.name.toLowerCase().includes(searchQuery.toLowerCase())
      );

      const mineFilter =
        activeTab === "your" ? checkUserOwnsAgent(user, agent) : true;

      return (nameMatches || labelMatches) && mineFilter;
    });
  }, [agentsFilteredByFilters, searchQuery, activeTab, user]);

  const featuredAgents = memoizedCurrentlyVisibleAgents.filter(
    (agent) => agent.is_featured
  );
  const allAgents = memoizedCurrentlyVisibleAgents.filter(
    (agent) => !agent.is_featured
  );

  const agentCount = featuredAgents.length + allAgents.length;

  return (
    <SettingsLayouts.Root
      data-testid="AgentsPage/container"
      aria-label="Agents Page"
    >
      <SettingsLayouts.Header
        icon={SvgOnyxOctagon}
        title="Agents"
        description="Customize AI behavior and knowledge for you and your team's use cases."
        rightChildren={
          <Button
            href="/app/agents/create"
            icon={SvgPlus}
            aria-label="AgentsPage/new-agent-button"
          >
            New Agent
          </Button>
        }
      >
        <div className="flex flex-col gap-2">
          <div className="flex flex-row items-center gap-2">
            <div className="flex-2">
              <InputTypeIn
                ref={searchInputRef}
                placeholder="Search agents..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                searchIcon
              />
            </div>
            <div className="flex-1">
              <Tabs
                value={activeTab}
                onValueChange={(value) => setActiveTab(value as "all" | "your")}
              >
                <Tabs.List>
                  <Tabs.Trigger value="all">All Agents</Tabs.Trigger>
                  <Tabs.Trigger value="your">Your Agents</Tabs.Trigger>
                </Tabs.List>
              </Tabs>
            </div>
          </div>
          <div className="flex flex-row gap-2">{filterBar}</div>
        </div>
      </SettingsLayouts.Header>

      {/* Agents List */}
      <SettingsLayouts.Body>
        {/* Agents Studio Ecosystem Infographic Banner */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mb-6 rounded-20 border border-border-01 bg-gradient-to-br from-background-neutral-00 via-background-tint-01 to-[#ECEEFF]/55 dark:to-[#1C224F]/45 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5"
        >
          <div className="flex items-center gap-4">
            {/* Animated SVG Agent Network Emblem */}
            <svg viewBox="0 0 96 96" className="h-20 w-20 shrink-0">
              <circle
                cx="48"
                cy="48"
                r="40"
                fill="none"
                stroke="#343CED"
                strokeOpacity="0.2"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <line x1="48" y1="48" x2="20" y2="24" stroke="#343CED" strokeOpacity="0.45" strokeWidth="1.5" />
              <line x1="48" y1="48" x2="78" y2="26" stroke="#343CED" strokeOpacity="0.45" strokeWidth="1.5" />
              <line x1="48" y1="48" x2="22" y2="74" stroke="#343CED" strokeOpacity="0.45" strokeWidth="1.5" />
              <line x1="48" y1="48" x2="76" y2="72" stroke="#343CED" strokeOpacity="0.45" strokeWidth="1.5" />
              <motion.circle
                cx="20"
                cy="24"
                r="6"
                fill="#D8FD49"
                stroke="#0A0A0A"
                strokeWidth="1.5"
                animate={{ scale: [1, 1.18, 1] }}
                transition={{ duration: 2.2, repeat: Infinity }}
              />
              <circle cx="78" cy="26" r="5" fill="#343CED" />
              <circle cx="22" cy="74" r="5" fill="#0B875B" />
              <circle cx="76" cy="72" r="5" fill="#343CED" />
              <rect x="33" y="33" width="30" height="30" rx="10" fill="#0A0A0A" />
              <text
                x="48"
                y="52"
                textAnchor="middle"
                fill="#D8FD49"
                fontSize="11"
                fontWeight="800"
              >
                Q+
              </text>
            </svg>

            <div className="flex flex-col gap-1">
              <div className="inline-flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D8FD49] text-[#0A0A0A] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                  <Sparkles className="h-3 w-3" />
                  Agent Studio
                </span>
                <span className="text-xs font-medium text-text-03">
                  Multi-source orchestration
                </span>
              </div>
              <h2 className="text-base font-bold text-text-05">
                {nonBuiltinAgents.length} Custom Agents Ready in Workspace
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-text-03 mt-0.5">
                <span className="inline-flex items-center gap-1 font-semibold text-text-04">
                  <Bot className="h-3.5 w-3.5 text-[#343CED]" />
                  {featuredAgents.length} Featured
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-text-04">
                  <Zap className="h-3.5 w-3.5 text-emerald-600" />
                  {nonBuiltinAgents.filter((a) => checkUserOwnsAgent(user, a)).length} Created by you
                </span>
              </div>
            </div>
          </div>

          {/* Floating Quick Blueprints */}
          <div className="flex flex-col gap-2 lg:items-end">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-03">
              Launch Blueprint
            </span>
            <div className="flex flex-wrap lg:justify-end gap-2">
              {[
                "Research Analyst",
                "Engineering Triage",
                "Executive Brief",
              ].map((preset) => (
                <Link
                  key={preset}
                  href="/app/agents/create"
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-01 bg-background-neutral-00 hover:border-[#343CED] hover:text-[#343CED] px-3 py-1.5 text-xs font-semibold text-text-04 shadow-xs transition-all"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#343CED]" />
                  {preset}
                </Link>
              ))}
            </div>
          </div>
        </motion.div>

        {agentCount === 0 ? (
          <Text
            as="p"
            className="w-full h-full flex flex-col items-center justify-center py-12"
            text03
          >
            No Agents found
          </Text>
        ) : (
          <>
            <AgentsSection
              title="Featured Agents"
              description="Curated by your team"
              agents={featuredAgents}
            />
            <AgentsSection title="All Agents" agents={allAgents} />
            <TextSeparator
              count={agentCount}
              text={agentCount === 1 ? "Agent" : "Agents"}
            />
          </>
        )}
        <div className="pb-20" />
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
