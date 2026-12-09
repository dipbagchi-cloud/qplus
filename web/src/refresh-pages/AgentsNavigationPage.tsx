"use client";

import { useMemo, useState, useRef } from "react";
import AgentCard from "@/sections/agents/AgentCard";
import AgentCatalogSection from "@/sections/agents/AgentCatalogSection";
import { useUser } from "@/providers/UserProvider";
import { checkUserOwnsAgent } from "@/lib/agents/utils";
import { useAgents } from "@/lib/agents/hooks";
import { useWorkflowsSummary } from "@/lib/agents/workflowHooks";
import { AgentWorkflowSummaryItem } from "@/lib/agents/workflowTypes";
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
  summaryMap: Record<number, AgentWorkflowSummaryItem>;
  onRunTriggered: () => void;
}

function AgentsSection({
  title,
  description,
  agents,
  summaryMap,
  onRunTriggered,
}: AgentsSectionProps) {
  if (agents.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Text as="p" headingH3>
          {title}
        </Text>
        {description && (
          <Text as="p" secondaryBody text03>
            {description}
          </Text>
        )}
      </div>
      <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {agents
          .slice()
          .sort((a, b) => b.id - a.id)
          .map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              workflowSummary={summaryMap[agent.id]}
              onRunTriggered={onRunTriggered}
            />
          ))}
      </div>
    </div>
  );
}

export default function AgentsNavigationPage() {
  const { agents } = useAgents();
  const { summaryMap, refresh: refreshWorkflowSummary } = useWorkflowsSummary();
  const { user } = useUser();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "your" | "scheduled">(
    "all"
  );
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
    const q = searchQuery.toLowerCase();
    return agentsFilteredByFilters.filter((agent) => {
      const nameMatches =
        agent.name.toLowerCase().includes(q) ||
        agent.description.toLowerCase().includes(q);
      const labelMatches = agent.labels?.some((label) =>
        label.name.toLowerCase().includes(q)
      );

      const tabMatch =
        activeTab === "your"
          ? checkUserOwnsAgent(user, agent)
          : activeTab === "scheduled"
            ? Boolean(
                summaryMap[agent.id]?.schedule_enabled ||
                  summaryMap[agent.id]?.trigger_on_new_docs
              )
            : true;

      return (nameMatches || labelMatches) && tabMatch;
    });
  }, [agentsFilteredByFilters, searchQuery, activeTab, user, summaryMap]);

  const yourAgents = useMemo(
    () =>
      memoizedCurrentlyVisibleAgents.filter((agent) =>
        checkUserOwnsAgent(user, agent)
      ),
    [memoizedCurrentlyVisibleAgents, user]
  );

  const featuredAgents = useMemo(
    () =>
      memoizedCurrentlyVisibleAgents.filter(
        (agent) => agent.is_featured && !checkUserOwnsAgent(user, agent)
      ),
    [memoizedCurrentlyVisibleAgents, user]
  );

  const availableAgents = useMemo(
    () =>
      memoizedCurrentlyVisibleAgents.filter(
        (agent) => !agent.is_featured && !checkUserOwnsAgent(user, agent)
      ),
    [memoizedCurrentlyVisibleAgents, user]
  );

  const agentCount = memoizedCurrentlyVisibleAgents.length;

  return (
    <SettingsLayouts.Root
      data-testid="AgentsPage/container"
      aria-label="Explore Agents Page"
    >
      <SettingsLayouts.Header
        icon={SvgOnyxOctagon}
        title="Explore Agents"
        description="Customize AI behavior, workflows, and scheduled automations for you and your team."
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
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex-2">
              <InputTypeIn
                ref={searchInputRef}
                placeholder="Search agents and catalog..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                searchIcon
              />
            </div>
            <div className="flex-1">
              <Tabs
                value={activeTab}
                onValueChange={(value) =>
                  setActiveTab(value as "all" | "your" | "scheduled")
                }
              >
                <Tabs.List>
                  <Tabs.Trigger value="all">All Agents</Tabs.Trigger>
                  <Tabs.Trigger value="your">Your Agents</Tabs.Trigger>
                  <Tabs.Trigger value="scheduled">Scheduled</Tabs.Trigger>
                </Tabs.List>
              </Tabs>
            </div>
          </div>
          <div className="flex flex-row gap-2">{filterBar}</div>
        </div>
      </SettingsLayouts.Header>

      <SettingsLayouts.Body>
        <div className="flex flex-col gap-6">
          {/* Expandable 71-Template Agent Catalog (Images 1 & 2) */}
          <AgentCatalogSection searchQuery={searchQuery} />

          {agentCount === 0 ? (
            <div className="rounded-16 border border-dashed border-border-01 py-12 px-6 text-center flex flex-col items-center gap-2">
              <Text as="p" text03>
                {activeTab === "scheduled"
                  ? "No scheduled agents yet. Open any agent or pick a template from the catalog above to set up a workflow schedule."
                  : "No agents found matching your filters."}
              </Text>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {yourAgents.length > 0 && (
                <AgentsSection
                  title="Your Agents"
                  description="Agents created and managed by you"
                  agents={yourAgents}
                  summaryMap={summaryMap}
                  onRunTriggered={() => void refreshWorkflowSummary()}
                />
              )}
              {featuredAgents.length > 0 && (
                <AgentsSection
                  title="Featured Agents"
                  description="Curated by your team"
                  agents={featuredAgents}
                  summaryMap={summaryMap}
                  onRunTriggered={() => void refreshWorkflowSummary()}
                />
              )}
              {availableAgents.length > 0 && (
                <AgentsSection
                  title="Available Agents"
                  description="Shared across your workspace"
                  agents={availableAgents}
                  summaryMap={summaryMap}
                  onRunTriggered={() => void refreshWorkflowSummary()}
                />
              )}
              <TextSeparator
                count={agentCount}
                text={agentCount === 1 ? "Agent" : "Agents"}
              />
            </div>
          )}
          <div className="pb-20" />
        </div>
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
