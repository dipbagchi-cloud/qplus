"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  Button,
  IconTooltip,
  LineItemButton,
  useCreateModal,
  type DropdownMenuItem,
} from "@opal/components";
import { Hoverable } from "@opal/core";
import { Section, toast } from "@opal/layouts";
import {
  SvgBarChart,
  SvgClock,
  SvgInfo,
  SvgEdit,
  SvgPinned,
  SvgPlayCircle,
  SvgShare,
} from "@opal/icons";
import { useNavigation } from "@opal/navigation";
import type { IconProps } from "@opal/types";
import { cn } from "@opal/utils";
import { ShareAgentModal } from "@/lib/agents/components/ShareAgentModal";
import { usePinnedAgents } from "@/lib/agents/hooks";
import type { MinimalAgent } from "@/lib/agents/types";
import { useAppPosition } from "@/lib/navigation/hooks";
import { can } from "@/lib/permissions/resource-actions";
import { useTierAtLeast } from "@/lib/tiers/hooks";
import { Tier } from "@/lib/tiers/types";
import { noProp } from "@/lib/utils";
import AgentAvatar from "@/refresh-components/avatars/AgentAvatar";
import CustomizeRowActions from "@/sections/customize/CustomizeRowActions";
import { triggerWorkflowRun } from "@/lib/agents/workflowSvc";
import type { AgentWorkflowSummaryItem } from "@/lib/agents/workflowTypes";

export interface AgentRowProps {
  agent: MinimalAgent;
  /** The agent's owner is the signed-in user. */
  mine: boolean;
  /** Opens this agent's details, which the listing renders. */
  onView: () => void;
  /** This agent's viewer is open: the row keeps its hover look under it. */
  viewing?: boolean;
  /** The agent's workflow and schedule, when it has one. */
  workflowSummary?: AgentWorkflowSummaryItem;
  /** Called after "Run workflow now" starts a run. */
  onRunTriggered?: () => void;
}

// Whether the pin icon below shows the pinned pose. A context, so the icon
// stays one component across both states and its rotation can animate.
const PinnedContext = createContext(false);

/** The upright pin, turned 45° clockwise (slanted) while unpinned. */
function RotatingPinIcon({ className, ...props }: IconProps) {
  const pinned = useContext(PinnedContext);
  return (
    <SvgPinned
      {...props}
      className={cn(
        className,
        "transition-transform duration-200 ease-out motion-reduce:transition-none",
        !pinned && "rotate-45"
      )}
    />
  );
}

/** One agent in the Agents list: avatar, name, owner and description. The
 * pin shows at rest while pinned; the menu holds the other actions. */
export function AgentRow({
  agent,
  mine,
  onView,
  viewing = false,
  workflowSummary,
  onRunTriggered,
}: AgentRowProps) {
  const t = useTranslations("agents");
  const appPosition = useAppPosition();
  const navigation = useNavigation();
  const { pinnedAgents, togglePinnedAgent, canWritePins } = usePinnedAgents();
  const pinned = useMemo(
    () => pinnedAgents.some((pinnedAgent) => pinnedAgent.id === agent.id),
    [agent.id, pinnedAgents]
  );
  const businessTier = useTierAtLeast(Tier.BUSINESS);
  const shareAgentModal = useCreateModal();

  // A failed pin write reverts the pin; say so rather than fail silently.
  const setPinned = useCallback(
    async (next: boolean) => {
      try {
        await togglePinnedAgent(agent, next);
      } catch {
        toast.error(t("card.pinFailed.message"));
      }
    },
    [togglePinnedAgent, agent, t]
  );

  // Starting a chat pins the agent to the sidebar.
  const startChat = useCallback(() => {
    if (!pinned) void setPinned(true);
    appPosition.openAgent(agent.id);
  }, [pinned, setPinned, agent, appPosition]);

  const source = mine
    ? t("row.source.mine")
    : agent.owner?.email
      ? t("row.source.owner", { email: agent.owner.email })
      : agent.owner_group
        ? t("row.source.group", { group: agent.owner_group.name })
        : t("row.source.onyx");

  const hasWorkflow = Boolean(
    workflowSummary?.schedule_enabled ||
      workflowSummary?.mode === "steps" ||
      workflowSummary?.trigger_on_new_docs
  );
  const runWorkflow = useCallback(async () => {
    try {
      await triggerWorkflowRun(agent.id);
      toast.success(t("row.workflow.runStarted", { name: agent.name }));
      onRunTriggered?.();
    } catch (err) {
      toast.error(
        t("row.workflow.runFailed", {
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }, [agent.id, agent.name, onRunTriggered, t]);

  const menu: DropdownMenuItem[] = [
    ...(hasWorkflow
      ? [
          {
            kind: "action" as const,
            id: "run-workflow",
            icon: SvgPlayCircle,
            title: t("row.workflow.runNow"),
            onSelect: () => void runWorkflow(),
          },
        ]
      : []),
    {
      kind: "action",
      id: "details",
      icon: SvgInfo,
      title: t("row.viewDetails"),
      onSelect: onView,
    },
    ...(can(agent, "edit")
      ? [
          {
            kind: "action" as const,
            id: "edit",
            icon: SvgEdit,
            title: t("card.edit.tooltip"),
            onSelect: () => navigation.go(`/app/agents/edit/${agent.id}`),
          },
        ]
      : []),
    ...(can(agent, "share")
      ? [
          {
            kind: "action" as const,
            id: "share",
            icon: SvgShare,
            title: t("card.share.tooltip"),
            onSelect: () => shareAgentModal.toggle(true),
          },
        ]
      : []),
    ...(can(agent, "view_stats") && businessTier
      ? [
          {
            kind: "action" as const,
            id: "stats",
            icon: SvgBarChart,
            title: t("card.viewStats.tooltip"),
            onSelect: () => navigation.go(`/ee/agents/stats/${agent.id}`),
          },
        ]
      : []),
  ];

  return (
    <>
      {shareAgentModal.isOpen && (
        <shareAgentModal.Provider>
          <ShareAgentModal agentId={agent.id} />
        </shareAgentModal.Provider>
      )}
      <Hoverable.Root group="AgentRow" data-testid="AgentRow">
        <LineItemButton
          icon={(props) => <AgentAvatar agent={agent} {...props} />}
          title={agent.name}
          titleMaxLines={1}
          description={
            agent.description
              ? t("row.subtitle", { source, description: agent.description })
              : source
          }
          descriptionMaxLines={1}
          interaction={viewing ? "hover" : undefined}
          // Opening an agent starts a chat with it; its details are in the
          // menu. Only a single click opens it: a row action such as Turn on
          // can leave under the pointer, so the second click of a
          // double-click lands on the row.
          onClick={(event) => {
            if (event.detail <= 1) startChat();
          }}
          rightChildren={
            <Section
              flexDirection="row"
              alignItems="center"
              width="auto"
              height="auto"
              gap={0}
            >
              {workflowSummary?.schedule_enabled && (
                <IconTooltip
                  icon={SvgClock}
                  status="success"
                  aria-label={t("row.workflow.scheduled")}
                  tooltip={
                    workflowSummary.human_readable_schedule ??
                    t("row.workflow.scheduled")
                  }
                />
              )}
              <Hoverable.Item group="AgentRow" revealed={pinned}>
                <PinnedContext.Provider value={pinned}>
                  <Button
                    size="sm"
                    icon={RotatingPinIcon}
                    prominence="tertiary"
                    disabled={!canWritePins}
                    onClick={noProp(() => void setPinned(!pinned))}
                    aria-label={
                      pinned ? t("card.unpin.tooltip") : t("card.pin.tooltip")
                    }
                    tooltip={
                      pinned ? t("card.unpin.tooltip") : t("card.pin.tooltip")
                    }
                  />
                </PinnedContext.Provider>
              </Hoverable.Item>
              <CustomizeRowActions
                menuLabel={t("row.menu", { name: agent.name })}
                menu={menu}
              />
            </Section>
          }
        />
      </Hoverable.Root>
    </>
  );
}
