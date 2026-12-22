"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import useSWR from "swr";
import {
  Activity,
  Bot,
  Cable,
  Check,
  Database,
  ExternalLink,
  GitBranch,
  Layers,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
} from "lucide-react";
import { cn } from "@opal/utils";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { SWR_KEYS } from "@/lib/swr-keys";
import { useUser } from "@/providers/UserProvider";
import useCCPairs from "@/hooks/useCCPairs";
import {
  useConnectorIndexingStatusWithPagination,
  useConnectorStatus,
} from "@/lib/hooks";
import { useAgents } from "@/lib/agents/hooks";
import { useWorkflowsSummary } from "@/lib/agents/workflowHooks";
import { useLLMProviders } from "@/lib/languageModels/hooks";
import { useAvailableTools } from "@/hooks/useAvailableTools";
import { useProjectsContext } from "@/providers/ProjectsContext";
import useChatSessions from "@/hooks/useChatSessions";
import { getSourceMetadata } from "@/lib/sources";
import { runConnector } from "@/lib/connector";
import { toast } from "@/hooks/useToast";
import { MCPServersResponse } from "@/lib/tools/interfaces";
import {
  BaseModelTier,
  SANDBOX_CONNECTORS,
  SIMULATION_PRESETS,
  SimConfig,
  SimLevers,
  SimLogEntry,
  SimReviewItem,
  SimSnapshot,
  SimSourceNode,
  SimulationHorizon,
  SimulationSpeed,
  createInitialSnapshot,
  stepSimulation,
} from "./simulationEngine";
import RotaryLever from "./RotaryLever";
import LiveFlowCanvas from "./LiveFlowCanvas";
import TelemetryCharts from "./TelemetryCharts";

interface KGEntityTypeView {
  entity_types?: Record<string, Array<{ name: string; active: boolean }>>;
  source_statistics?: Record<
    string,
    { source_name: string; entities_count: number }
  >;
}

const DEFAULT_CONFIG: SimConfig = {
  horizonDays: 365,
  speed: 2,
  modelTier: "balanced",
  smartRouting: true,
  feedbackLoop: true,
  autoSync: true,
  budgetUsd: 1200,
  feedMode: "hybrid",
  levers: {
    gain: 6.5,
    noiseGate: 5.5,
    humanReview: 5.5,
    autonomy: 6.0,
  },
};

const QUICK_USER_PROMPTS = [
  "Summarize Q4 SLA breaches & generate executive Excel + dashboard",
  "Trace root cause of deployment regression from GitHub + Slack",
  "Draft client renewal brief using connected CRM + contracts",
];

export default function LiveSimulationStudio() {
  const { isAdmin, isCurator } = useUser();
  const canManageConnectors = isAdmin || isCurator;

  // ── Real Workspace Telemetry Hooks (role-safe) ───────────────────────────
  const { ccPairs, refetch: refetchBasicCCPairs } = useCCPairs(true);
  const { data: adminIndexingGroups, refreshAllData: refreshAdminIndexing } =
    useConnectorIndexingStatusWithPagination({}, 30000, canManageConnectors);
  const { data: fullConnectorStatuses } = useConnectorStatus(
    30000,
    canManageConnectors
  );
  const { agents } = useAgents();
  const { summaryMap: workflowsSummary } = useWorkflowsSummary();
  const { llmProviders, defaultText } = useLLMProviders();
  const { tools } = useAvailableTools();
  const { projects, allRecentFiles, beginUpload, refreshRecentFiles } =
    useProjectsContext();
  const { chatSessions } = useChatSessions();
  const fileUploadRef = useRef<HTMLInputElement | null>(null);

  const { data: mcpResp } = useSWR<MCPServersResponse>(
    SWR_KEYS.mcpServers,
    errorHandlingFetcher,
    { revalidateOnFocus: false }
  );

  const { data: kgExposed } = useSWR<boolean>(
    isAdmin ? "/api/admin/kg/exposed" : null,
    errorHandlingFetcher,
    { revalidateOnFocus: false }
  );
  const { data: kgEntityData } = useSWR<KGEntityTypeView>(
    isAdmin && kgExposed ? "/api/admin/kg/entity-types" : null,
    errorHandlingFetcher,
    { revalidateOnFocus: false }
  );

  // ── Compute Live Real Counts ─────────────────────────────────────────────
  const realDocsCount = useMemo(() => {
    if (adminIndexingGroups && adminIndexingGroups.length > 0) {
      return adminIndexingGroups.reduce(
        (sum, grp) => sum + (grp.summary?.total_docs_indexed ?? 0),
        0
      );
    }
    return ccPairs.length * 120 + allRecentFiles.length;
  }, [adminIndexingGroups, allRecentFiles.length, ccPairs.length]);

  const realKgEntitiesCount = useMemo(() => {
    if (!kgEntityData?.source_statistics) return 0;
    return Object.values(kgEntityData.source_statistics).reduce(
      (sum, s) => sum + (s.entities_count ?? 0),
      0
    );
  }, [kgEntityData]);

  const realModelOptions = useMemo(() => {
    if (!llmProviders) return [];
    const items: Array<{ label: string; provider: string }> = [];
    for (const p of llmProviders) {
      for (const m of p.model_configurations) {
        if (m.is_visible) {
          items.push({
            label: m.effectiveDisplayName || m.name,
            provider: p.provider,
          });
        }
      }
    }
    return items;
  }, [llmProviders]);

  const activeModelLabel = useMemo(() => {
    if (defaultText?.model_name) return defaultText.model_name;
    if (realModelOptions[0]) return realModelOptions[0].label;
    return "Balanced Router";
  }, [defaultText, realModelOptions]);

  const realMcpServers = mcpResp?.mcp_servers ?? [];

  // ── Config & Source Toggles State ────────────────────────────────────────
  const [config, setConfig] = useState<SimConfig>(DEFAULT_CONFIG);
  const [activePresetId, setActivePresetId] = useState<string>("live_baseline");
  const [sourceOverrides, setSourceOverrides] = useState<
    Record<string, { enabled?: boolean; boost?: number }>
  >({});
  const [syncingConnectorId, setSyncingConnectorId] = useState<number | null>(
    null
  );

  // Build unified Real + Sandbox source list
  const sources = useMemo<SimSourceNode[]>(() => {
    const nodes: SimSourceNode[] = [];

    if (adminIndexingGroups && adminIndexingGroups.length > 0) {
      for (const group of adminIndexingGroups) {
        const meta = getSourceMetadata(group.source);
        const firstStatus = group.indexing_statuses[0];
        const status: SimSourceNode["status"] =
          group.summary.active_connectors > 0
            ? firstStatus && "in_progress" in firstStatus && firstStatus.in_progress
              ? "syncing"
              : "active"
            : "paused";
        const id = `real-src-${group.source}`;
        const ov = sourceOverrides[id];
        nodes.push({
          id,
          label: meta.displayName || group.source,
          kind: "connector",
          sourceType: group.source,
          docsCount: group.summary.total_docs_indexed ?? 0,
          status,
          isReal: true,
          enabled: ov?.enabled ?? true,
          boost: ov?.boost ?? 1,
          ccPairId:
            firstStatus && "cc_pair_id" in firstStatus
              ? firstStatus.cc_pair_id
              : undefined,
        });
      }
    } else if (ccPairs.length > 0) {
      const seen = new Set<string>();
      for (const pair of ccPairs) {
        if (seen.has(pair.source)) continue;
        seen.add(pair.source);
        const meta = getSourceMetadata(pair.source);
        const id = `real-pair-${pair.source}`;
        const ov = sourceOverrides[id];
        nodes.push({
          id,
          label: meta.displayName || pair.source,
          kind: "connector",
          sourceType: pair.source,
          docsCount: 0,
          status: pair.has_successful_run ? "active" : "paused",
          isReal: true,
          enabled: ov?.enabled ?? true,
          boost: ov?.boost ?? 1,
        });
      }
    }

    for (const mcp of realMcpServers) {
      const id = `real-mcp-${mcp.id}`;
      const ov = sourceOverrides[id];
      nodes.push({
        id,
        label: mcp.name,
        kind: "mcp",
        sourceType: "mcp",
        docsCount: 0,
        status: "active",
        isReal: true,
        enabled: ov?.enabled ?? true,
        boost: ov?.boost ?? 1,
      });
    }

    // Always surface User Library / Projects feed if user has uploaded files
    const libraryFilesCount = allRecentFiles.length;
    const libId = "real-library";
    nodes.push({
      id: libId,
      label: "User Library & Files",
      kind: "library",
      sourceType: "file",
      docsCount: libraryFilesCount,
      status: "active",
      isReal: true,
      enabled: sourceOverrides[libId]?.enabled ?? true,
      boost: sourceOverrides[libId]?.boost ?? 1,
    });

    if (config.feedMode === "hybrid") {
      SANDBOX_CONNECTORS.forEach((sb, idx) => {
        // Avoid duplicate if same sourceType already exists cleanly as real
        const alreadyReal = nodes.some(
          (n) => n.isReal && n.sourceType === sb.sourceType
        );
        if (alreadyReal) return;
        const id = `sandbox-${idx}`;
        const ov = sourceOverrides[id];
        nodes.push({
          ...sb,
          id,
          enabled: ov?.enabled ?? sb.enabled,
          boost: ov?.boost ?? sb.boost,
        });
      });
    }

    return nodes;
  }, [
    adminIndexingGroups,
    allRecentFiles.length,
    ccPairs,
    config.feedMode,
    realMcpServers,
    sourceOverrides,
  ]);

  // ── Simulation Playback State ────────────────────────────────────────────
  const [snapshot, setSnapshot] = useState<SimSnapshot>(() =>
    createInitialSnapshot(realDocsCount, agents.length, realKgEntitiesCount)
  );
  const sourcesRef = useRef(sources);
  const configRef = useRef(config);
  const agentsCountRef = useRef(agents.length);
  const realCountsRef = useRef({
    docs: realDocsCount,
    agents: agents.length,
    kg: realKgEntitiesCount,
  });
  useEffect(() => {
    sourcesRef.current = sources;
    configRef.current = config;
    agentsCountRef.current = Math.max(1, agents.length);
    realCountsRef.current = {
      docs: realDocsCount,
      agents: agents.length,
      kg: realKgEntitiesCount,
    };
  }, [sources, config, agents.length, realDocsCount, realKgEntitiesCount]);

  // Seed live counts on first real data arrival cleanly without synchronous setState-in-effect
  const seededRealRef = useRef(false);
  useEffect(() => {
    if (seededRealRef.current) return;
    if (realDocsCount > 0 || realKgEntitiesCount > 0 || agents.length > 0) {
      seededRealRef.current = true;
      const timerId = window.setTimeout(() => {
        setSnapshot((prev) =>
          prev.day < 2
            ? createInitialSnapshot(
                realDocsCount,
                agents.length,
                realKgEntitiesCount,
                prev.baselineHistory
              )
            : prev
        );
      }, 0);
      return () => window.clearTimeout(timerId);
    }
    return undefined;
  }, [agents.length, realDocsCount, realKgEntitiesCount]);

  // Lightweight 280ms simulation step timer (keeps main thread & interactions fast)
  useEffect(() => {
    if (!snapshot.running) return;
    const timer = window.setInterval(() => {
      setSnapshot((prev) => {
        if (!prev.running) return prev;
        const deltaDays = Math.max(
          0.5,
          (configRef.current.horizonDays / 160) * configRef.current.speed
        );
        return stepSimulation(
          prev,
          sourcesRef.current,
          configRef.current,
          agentsCountRef.current,
          deltaDays
        );
      });
    }, 280);
    return () => window.clearInterval(timer);
  }, [snapshot.running]);

  // ── Normal User Query Trace Simulator ────────────────────────────────────
  const visibleAgents = useMemo(
    () => agents.filter((a) => a.id !== 0),
    [agents]
  );
  const [selectedAgentId, setSelectedAgentId] = useState<number>(0);
  const [userQueryInput, setUserQueryInput] = useState<string>(
    QUICK_USER_PROMPTS[0]!
  );
  const [queryPulseTrigger, setQueryPulseTrigger] = useState<number>(0);
  const [activeTrace, setActiveTrace] = useState<{
    agentName: string;
    prompt: string;
    steps: string[];
    modeLabel: string;
  } | null>(null);

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) ?? agents[0] ?? null,
    [agents, selectedAgentId]
  );

  const runSimulatedQueryTrace = useCallback(
    (promptOverride?: string) => {
      const q = (promptOverride ?? userQueryInput).trim();
      if (!q) return;
      if (promptOverride) setUserQueryInput(promptOverride);
      setQueryPulseTrigger((c) => c + 1);

      const agentName = selectedAgent?.name || "Q.Core Default Assistant";
      const enabledCount = sources.filter((s) => s.enabled).length;
      const traceSteps = [
        `ACL Guard: Verified user permissions across ${enabledCount} live/hybrid sources`,
        `Hybrid + EKG: Traversed ${snapshot.unlockedOntologies.slice(0, 3).join(", ")} (${snapshot.snrDb >= 0 ? "+" : ""}${snapshot.snrDb} dB SNR)`,
        `Model Router: Routed to ${activeModelLabel}${config.smartRouting ? " (Smart Cost-Opt)" : ""}`,
        `Execution: ${snapshot.autonomyPct >= 50 ? "Auto-resolved cleanly" : "Flagged citation check -> Needs-You queue"}`,
      ];
      setActiveTrace({
        agentName,
        prompt: q,
        steps: traceSteps,
        modeLabel:
          snapshot.autonomyPct >= 50 ? "Auto-Resolved" : "Assisted Review",
      });
      setSnapshot((prev) => {
        const nextLog: SimLogEntry = {
          id: `log-trace-${Date.now()}`,
          day: Math.round(prev.day),
          category: "USER",
          message: `${agentName}: "${q.slice(0, 42)}${q.length > 42 ? "…" : ""}"`,
          tone: "pink",
        };
        return {
          ...prev,
          logs: [nextLog, ...prev.logs].slice(0, 14),
        };
      });
    },
    [
      activeModelLabel,
      config.smartRouting,
      selectedAgent?.name,
      snapshot.autonomyPct,
      snapshot.snrDb,
      snapshot.unlockedOntologies,
      sources,
      userQueryInput,
    ]
  );

  // ── Actions: Restart, Presets, Review Approve, Real Connector Sync ───────
  const handleRestart = useCallback(
    (preserveBaseline: boolean = true) => {
      setSnapshot((prev) =>
        createInitialSnapshot(
          realDocsCount,
          agents.length,
          realKgEntitiesCount,
          preserveBaseline && prev.history.length > 2
            ? prev.history
            : prev.baselineHistory
        )
      );
    },
    [agents.length, realDocsCount, realKgEntitiesCount]
  );

  const handleApplyPreset = useCallback(
    (presetId: string) => {
      const preset = SIMULATION_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setActivePresetId(preset.id);
      setConfig((prev) => ({
        ...prev,
        ...preset.configPatch,
        levers: {
          ...prev.levers,
          ...preset.configPatch.levers,
        },
      }));
      handleRestart(true);
    },
    [handleRestart]
  );

  const handleResolveReview = useCallback(
    (item: SimReviewItem, resolution: "approve" | "fix") => {
      setSnapshot((prev) => {
        const nextLog: SimLogEntry = {
          id: `log-rev-${Date.now()}`,
          day: Math.round(prev.day),
          category: "REVIEW",
          message: `${resolution === "approve" ? "Approved" : "Corrected"} ${item.department} rule (+${item.impactQuality}% QA)`,
          tone: "emerald",
        };
        return {
          ...prev,
          qualityPct: Number(
            Math.min(99, prev.qualityPct + item.impactQuality).toFixed(1)
          ),
          feedbackMultiplier: Number(
            Math.min(1.85, prev.feedbackMultiplier + 0.04).toFixed(2)
          ),
          pendingReviews: prev.pendingReviews.filter((r) => r.id !== item.id),
          logs: [nextLog, ...prev.logs].slice(0, 14),
        };
      });
    },
    []
  );

  const handleTriggerRealSync = useCallback(
    async (sourceNode: SimSourceNode) => {
      if (!fullConnectorStatuses) return;
      const match = fullConnectorStatuses.find(
        (c) =>
          c.cc_pair_id === sourceNode.ccPairId ||
          c.connector.source === sourceNode.sourceType
      );
      if (!match) {
        toast.info("Open Admin Connectors to manage credentials for this source");
        return;
      }
      setSyncingConnectorId(match.cc_pair_id);
      try {
        const err = await runConnector(
          match.connector.id,
          [match.credential.id],
          false
        );
        if (err) {
          toast.error(`Sync failed: ${err}`);
        } else {
          toast.success(`Live indexing triggered for ${sourceNode.label}`);
          refreshAdminIndexing();
          void refetchBasicCCPairs();
        }
      } finally {
        setSyncingConnectorId(null);
      }
    },
    [fullConnectorStatuses, refetchBasicCCPairs, refreshAdminIndexing]
  );

  const updateLever = (key: keyof SimLevers, value: number) => {
    setConfig((prev) => ({
      ...prev,
      levers: { ...prev.levers, [key]: value },
    }));
  };

  const toggleSource = (id: string) => {
    setSourceOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        enabled: !(prev[id]?.enabled ?? sources.find((s) => s.id === id)?.enabled),
      },
    }));
  };

  const toggleSourceBoost = (id: string) => {
    const current = sources.find((s) => s.id === id)?.boost ?? 1;
    setSourceOverrides((prev) => ({
      ...prev,
      [id]: { ...prev[id], boost: current > 1 ? 1 : 2 },
    }));
  };

  const snrStatus =
    snapshot.snrDb >= 3.5
      ? { label: "Clean", cls: "text-emerald-600 dark:text-emerald-400" }
      : snapshot.snrDb >= 1.5
        ? { label: "Balanced", cls: "text-blue-600 dark:text-blue-400" }
        : { label: "Noisy", cls: "text-rose-600 dark:text-rose-400" };

  return (
    <div className="h-full w-full overflow-y-auto bg-gradient-to-b from-[#F4F7FC] via-[#F8FAFD] to-[#EEF3FB] dark:from-[#0B0F1A] dark:via-[#0D1322] dark:to-[#0A0E18] px-4 py-4 md:px-6 md:py-5">
      <div className="mx-auto max-w-[1440px] flex flex-col gap-4">
        {/* ── Top Command & Live Workspace Pulse Bar ────────────────────── */}
        <div className="relative overflow-hidden rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/95 dark:bg-[#111727]/95 p-3.5 shadow-sm">
          <div className="h-1 w-full absolute top-0 left-0 bg-gradient-to-r from-[#4285F4] via-[#9B72CB] to-[#EC4899]" />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#4285F4] via-[#9B72CB] to-[#EC4899] text-white shadow-sm">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base md:text-lg font-bold tracking-tight text-[#111827] dark:text-white">
                    Q.Core Live Application Simulator
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live Wired
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
                  <span>
                    <strong className="text-[#1F2937] dark:text-white">
                      {sources.filter((s) => s.isReal).length}
                    </strong>{" "}
                    real sources
                  </span>
                  <span>·</span>
                  <span>
                    <strong className="text-[#1F2937] dark:text-white">
                      {realDocsCount.toLocaleString()}
                    </strong>{" "}
                    docs
                  </span>
                  <span>·</span>
                  <span>
                    <strong className="text-[#1F2937] dark:text-white">
                      {Math.max(1, agents.length)}
                    </strong>{" "}
                    agents ({Object.keys(workflowsSummary).length} workflows)
                  </span>
                  <span>·</span>
                  <span>
                    <strong className="text-[#1F2937] dark:text-white">
                      {realMcpServers.length}
                    </strong>{" "}
                    MCP / {tools.length} tools
                  </span>
                  <span>·</span>
                  <span>
                    <strong className="text-[#1F2937] dark:text-white">
                      {projects.length}
                    </strong>{" "}
                    projects ·{" "}
                    <strong className="text-[#1F2937] dark:text-white">
                      {chatSessions.length}
                    </strong>{" "}
                    chats
                  </span>
                </div>
              </div>
            </div>

            {/* Playback & Horizon Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSnapshot((prev) => ({ ...prev, running: !prev.running }))
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4285F4] via-[#9B72CB] to-[#EC4899] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
              >
                {snapshot.running ? (
                  <>
                    <Pause className="h-3.5 w-3.5" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" /> Run
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleRestart(true)}
                className="inline-flex items-center gap-1 rounded-full border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F3F4F6] dark:hover:bg-white/10 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>

              <div className="flex items-center rounded-full border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFC] dark:bg-white/[0.04] p-0.5 text-[11px] font-semibold">
                {([30, 90, 365] as SimulationHorizon[]).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, horizonDays: h }))
                    }
                    className={cn(
                      "rounded-full px-2.5 py-1 transition cursor-pointer",
                      config.horizonDays === h
                        ? "bg-[#1A73E8] text-white"
                        : "text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#111827] dark:hover:text-white"
                    )}
                  >
                    {h}d
                  </button>
                ))}
              </div>

              <div className="flex items-center rounded-full border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFC] dark:bg-white/[0.04] p-0.5 text-[11px] font-semibold">
                {([1, 2, 4] as SimulationSpeed[]).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, speed: spd }))}
                    className={cn(
                      "rounded-full px-2 py-1 transition cursor-pointer",
                      config.speed === spd
                        ? "bg-[#EC4899] text-white"
                        : "text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#111827] dark:hover:text-white"
                    )}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Presets & Timeline Progress Strip */}
          <div className="mt-3 pt-2.5 border-t border-[#E5E7EB]/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {SIMULATION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.id)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer border",
                    activePresetId === preset.id
                      ? "bg-[#E8F0FE] dark:bg-[#4285F4]/25 border-[#4285F4] text-[#0B57D0] dark:text-[#93C5FD]"
                      : "bg-white dark:bg-white/[0.03] border-[#DCE3EE] dark:border-white/10 text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F1F5F9] dark:hover:bg-white/10"
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5 text-[11px] font-semibold tabular-nums text-[#444746] dark:text-[#C4C7C5]">
              <span>
                Day {Math.round(snapshot.day)} / {config.horizonDays}
              </span>
              <div className="w-28 h-2 rounded-full bg-[#E2E8F0] dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4285F4] via-[#9B72CB] to-[#EC4899] transition-all duration-200"
                  style={{
                    width: `${Math.min(100, (snapshot.day / config.horizonDays) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Live Neural Flow Stage ──────────────────────────────────────── */}
        <LiveFlowCanvas
          snapshot={snapshot}
          sources={sources}
          config={config}
          activeModelLabel={activeModelLabel}
          queryPulseTrigger={queryPulseTrigger}
          activeQueryText={activeTrace?.prompt}
        />

        {/* ── 4 Live KPI Readouts Strip ───────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/95 dark:bg-white/[0.04] p-3 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
              <span>Knowledge Graph &amp; Chunks</span>
              <GitBranch className="h-3.5 w-3.5 text-[#4285F4]" />
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[#111827] dark:text-white">
              {snapshot.entities.toLocaleString()}
              <span className="ml-1.5 text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6]">
                {snapshot.relations.toLocaleString()} rel
              </span>
            </div>
            <div className="mt-0.5 text-[10.5px] text-[#4285F4] font-medium tabular-nums">
              {snapshot.chunksIndexed.toLocaleString()} indexed ·{" "}
              {snapshot.chunksDropped.toLocaleString()} noise dropped
            </div>
          </div>

          <div className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/95 dark:bg-white/[0.04] p-3 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
              <span>Answer Quality &amp; SNR</span>
              <Sparkles className="h-3.5 w-3.5 text-[#EC4899]" />
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[#111827] dark:text-white">
              {snapshot.qualityPct.toFixed(1)}%
              <span className={cn("ml-2 text-xs font-bold", snrStatus.cls)}>
                {snapshot.snrDb >= 0 ? "+" : ""}
                {snapshot.snrDb} dB ({snrStatus.label})
              </span>
            </div>
            <div className="mt-0.5 text-[10.5px] text-[#EC4899] font-medium tabular-nums">
              Gate passes {snapshot.noisePassPct}% signal · ×
              {snapshot.feedbackMultiplier.toFixed(2)} HITL
            </div>
          </div>

          <div className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/95 dark:bg-white/[0.04] p-3 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
              <span>Agents &amp; Review Queue</span>
              <Bot className="h-3.5 w-3.5 text-[#34A853]" />
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[#111827] dark:text-white">
              {snapshot.autonomyPct.toFixed(0)}% auto
              <span className="ml-2 text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6]">
                {snapshot.reviewQueuePerWeek}/wk review
              </span>
            </div>
            <div className="mt-0.5 text-[10.5px] text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
              {snapshot.activeAgentsCount} active agents ·{" "}
              {snapshot.hoursSaved.toFixed(0)} hrs returned
            </div>
          </div>

          <div className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/95 dark:bg-white/[0.04] p-3 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
              <span>Token Spend &amp; Value</span>
              <Zap className="h-3.5 w-3.5 text-[#9B72CB]" />
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-[#111827] dark:text-white">
              ${snapshot.spendUsd.toLocaleString()}
              <span className="ml-2 text-xs font-bold text-[#9B72CB]">
                {snapshot.roiMultiple.toFixed(1)}× value
              </span>
            </div>
            <div className="mt-0.5 text-[10.5px] text-[#5F6368] dark:text-[#9AA0A6] font-medium tabular-nums">
              ${snapshot.valueUsd.toLocaleString()} value / ${config.budgetUsd}
              /mo cap
            </div>
          </div>
        </div>

        {/* ── 3-Column Interactive Control & Live Operations Deck ────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Col 1: Connect Live Data, Connectors & Maintenance (4 cols) */}
          <div className="lg:col-span-4 rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/95 dark:bg-[#111727]/95 p-4 flex flex-col gap-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cable className="h-4 w-4 text-[#4285F4]" />
                <h2 className="text-sm font-bold text-[#111827] dark:text-white">
                  Live Connectors &amp; Data
                </h2>
              </div>
              <div className="flex items-center rounded-full border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFC] dark:bg-white/[0.04] p-0.5 text-[10.5px] font-semibold">
                <button
                  type="button"
                  onClick={() =>
                    setConfig((p) => ({ ...p, feedMode: "live_only" }))
                  }
                  className={cn(
                    "rounded-full px-2 py-0.5 transition cursor-pointer",
                    config.feedMode === "live_only"
                      ? "bg-[#4285F4] text-white"
                      : "text-[#5F6368] dark:text-[#9AA0A6]"
                  )}
                >
                  Live Only
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfig((p) => ({ ...p, feedMode: "hybrid" }))
                  }
                  className={cn(
                    "rounded-full px-2 py-0.5 transition cursor-pointer",
                    config.feedMode === "hybrid"
                      ? "bg-[#9B72CB] text-white"
                      : "text-[#5F6368] dark:text-[#9AA0A6]"
                  )}
                >
                  Live + Sim
                </button>
              </div>
            </div>

            {/* Quick-Connect Provision Buttons */}
            <div className="flex flex-wrap gap-1.5">
              <Link
                href={
                  (canManageConnectors
                    ? "/admin/add-connector"
                    : "/app/settings/connectors") as Route
                }
                className="inline-flex items-center gap-1 rounded-full bg-[#E8F0FE] dark:bg-[#4285F4]/20 px-2.5 py-1 text-[11px] font-semibold text-[#1967D2] dark:text-[#93C5FD] hover:opacity-90 transition"
              >
                <Plus className="h-3 w-3" /> Connect Source
              </Link>
              {canManageConnectors && (
                <>
                  <Link
                    href={"/admin/actions/mcp" as Route}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F3E8FD] dark:bg-[#9B72CB]/20 px-2.5 py-1 text-[11px] font-semibold text-[#7E22CE] dark:text-[#D8B4FE] hover:opacity-90 transition"
                  >
                    <Wrench className="h-3 w-3" /> MCP
                  </Link>
                  <Link
                    href={"/admin/kg" as Route}
                    className="inline-flex items-center gap-1 rounded-full bg-[#FCE8F3] dark:bg-[#EC4899]/20 px-2.5 py-1 text-[11px] font-semibold text-[#BE185D] dark:text-[#F9A8D4] hover:opacity-90 transition"
                  >
                    <Database className="h-3 w-3" /> KG Setup
                  </Link>
                </>
              )}
              <Link
                href={"/app/agents/create" as Route}
                className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] dark:bg-[#34A853]/20 px-2.5 py-1 text-[11px] font-semibold text-[#137333] dark:text-[#86EFAC] hover:opacity-90 transition"
              >
                <Bot className="h-3 w-3" /> New Agent
              </Link>
              <button
                type="button"
                onClick={() => fileUploadRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] dark:bg-[#F9AB00]/20 px-2.5 py-1 text-[11px] font-semibold text-[#B45309] dark:text-[#FCD34D] hover:opacity-90 transition cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Upload Live File
              </button>
              <input
                ref={fileUploadRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files ? Array.from(e.target.files) : [];
                  if (picked.length > 0) {
                    void beginUpload(picked, null, (uploaded) => {
                      void refreshRecentFiles();
                      toast.success(
                        `Uploaded ${uploaded.user_files.length} live file(s) into Library`
                      );
                    });
                  }
                  e.target.value = "";
                }}
              />
            </div>

            {/* Source Streams List */}
            <div className="flex flex-col gap-1.5 max-h-[270px] overflow-y-auto pr-0.5">
              {sources.map((src) => (
                <div
                  key={src.id}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition",
                    src.enabled
                      ? "border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFD] dark:bg-white/[0.04]"
                      : "border-transparent bg-[#F1F5F9]/60 dark:bg-white/[0.02] opacity-60"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleSource(src.id)}
                    className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <span
                      className={cn(
                        "h-4 w-4 shrink-0 rounded flex items-center justify-center border text-[10px]",
                        src.enabled
                          ? src.isReal
                            ? "bg-[#4285F4] border-[#4285F4] text-white"
                            : "bg-[#EC4899] border-[#EC4899] text-white"
                          : "border-[#CBD5E1] dark:border-white/25"
                      )}
                    >
                      {src.enabled && <Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-[#111827] dark:text-white">
                          {src.label}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.2 text-[9px] font-bold uppercase",
                            src.isReal
                              ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                              : "bg-pink-500/15 text-pink-700 dark:text-pink-300"
                          )}
                        >
                          {src.isReal ? "Live" : "Sim"}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
                        {src.docsCount > 0
                          ? `${src.docsCount.toLocaleString()} docs`
                          : src.kind === "mcp"
                            ? "Live tool stream"
                            : "Ready"}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleSourceBoost(src.id)}
                      title="Toggle 2× stream rate"
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold cursor-pointer border transition",
                        src.boost > 1
                          ? "bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300"
                          : "border-[#DCE3EE] dark:border-white/10 text-[#64748B] dark:text-[#94A3B8]"
                      )}
                    >
                      {src.boost}×
                    </button>
                    {src.isReal &&
                      src.kind === "connector" &&
                      canManageConnectors && (
                        <button
                          type="button"
                          onClick={() => void handleTriggerRealSync(src)}
                          disabled={syncingConnectorId === src.ccPairId}
                          title="Run live index sync now"
                          className="rounded-full p-1 text-[#4285F4] hover:bg-[#E8F0FE] dark:hover:bg-[#4285F4]/20 transition cursor-pointer disabled:opacity-40"
                        >
                          <RefreshCw
                            className={cn(
                              "h-3.5 w-3.5",
                              syncingConnectorId === src.ccPairId &&
                                "animate-spin"
                            )}
                          />
                        </button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Col 2: Levers, Base Model & Budget (4 cols) */}
          <div className="lg:col-span-4 rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/95 dark:bg-[#111727]/95 p-4 flex flex-col gap-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#EC4899]" />
                <h2 className="text-sm font-bold text-[#111827] dark:text-white">
                  Control Levers &amp; Routing
                </h2>
              </div>
              <span className={cn("text-[11px] font-bold", snrStatus.cls)}>
                SNR {snapshot.snrDb >= 0 ? "+" : ""}
                {snapshot.snrDb} dB
              </span>
            </div>

            {/* 4 Rotary Dials */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
              <RotaryLever
                label="Ingest Gain"
                value={config.levers.gain}
                onChange={(v) => updateLever("gain", v)}
                accentHex="#4285F4"
                unitHint="Sync velocity"
              />
              <RotaryLever
                label="Noise Gate"
                value={config.levers.noiseGate}
                onChange={(v) => updateLever("noiseGate", v)}
                accentHex="#EC4899"
                unitHint={`${snapshot.noisePassPct}% signal`}
              />
              <RotaryLever
                label="Human Review"
                value={config.levers.humanReview}
                onChange={(v) => updateLever("humanReview", v)}
                accentHex="#34A853"
                unitHint="HITL QA"
              />
              <RotaryLever
                label="Autonomy"
                value={config.levers.autonomy}
                onChange={(v) => updateLever("autonomy", v)}
                accentHex="#9B72CB"
                unitHint="Agent reach"
              />
            </div>

            {/* Model Tier Pills (wired to real LLM context) */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
                <span>Model Tier</span>
                <span className="truncate max-w-[170px] text-[#111827] dark:text-white">
                  Live: {activeModelLabel}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: "frontier", label: "Frontier" },
                    { id: "balanced", label: "Balanced" },
                    { id: "efficient", label: "Fast" },
                    { id: "local", label: "Local" },
                  ] as Array<{ id: BaseModelTier; label: string }>
                ).map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({ ...p, modelTier: tier.id }))
                    }
                    className={cn(
                      "rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer border",
                      config.modelTier === tier.id
                        ? "bg-[#1A73E8] border-[#1A73E8] text-white shadow-2xs"
                        : "border-[#DCE3EE] dark:border-white/10 bg-[#F8FAFC] dark:bg-white/[0.03] text-[#444746] dark:text-[#C4C7C5]"
                    )}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Switches & Token Budget Slider */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {(
                [
                  { key: "smartRouting", label: "Smart Routing" },
                  { key: "feedbackLoop", label: "Feedback Loop" },
                  { key: "autoSync", label: "Auto Sync" },
                ] as const
              ).map((sw) => (
                <button
                  key={sw.key}
                  type="button"
                  onClick={() =>
                    setConfig((p) => ({ ...p, [sw.key]: !p[sw.key] }))
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer",
                    config[sw.key]
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                      : "border-[#DCE3EE] dark:border-white/15 text-[#64748B]"
                  )}
                >
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      config[sw.key] ? "bg-emerald-500" : "bg-slate-400"
                    )}
                  />
                  {sw.label}
                </button>
              ))}
            </div>

            <div className="pt-1">
              <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">
                  Monthly Token Budget
                </span>
                <span className="tabular-nums text-[#111827] dark:text-white">
                  ${config.budgetUsd.toLocaleString()}/mo
                </span>
              </div>
              <input
                type="range"
                min={200}
                max={12000}
                step={100}
                value={config.budgetUsd}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    budgetUsd: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#9B72CB] cursor-pointer"
              />
            </div>
          </div>

          {/* Col 3: Normal User Flow + Needs-You Review + Ticker (4 cols) */}
          <div className="lg:col-span-4 rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/95 dark:bg-[#111727]/95 p-4 flex flex-col gap-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#34A853]" />
                <h2 className="text-sm font-bold text-[#111827] dark:text-white">
                  User View &amp; HITL Queue
                </h2>
              </div>
              {selectedAgent && (
                <Link
                  href={`/app?agentId=${selectedAgent.id}&send-message=${encodeURIComponent(userQueryInput)}` as Route}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1A73E8] dark:text-[#93C5FD] hover:underline"
                >
                  Open in Live Chat <ExternalLink className="h-3 w-3" />
                </Link>
              )}
            </div>

            {/* Interactive Normal User Query Simulator */}
            <div className="rounded-xl border border-[#DCE3EE] dark:border-white/10 bg-[#F8FAFD] dark:bg-white/[0.04] p-2.5 flex flex-col gap-2">
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Select workspace agent"
                  value={selectedAgent?.id ?? 0}
                  onChange={(e) => setSelectedAgentId(Number(e.target.value))}
                  className="rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#182032] px-2 py-1 text-[11px] font-semibold text-[#111827] dark:text-white max-w-[140px]"
                >
                  <option value={0}>Default Q.Core</option>
                  {visibleAgents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <div className="flex-1 flex items-center gap-1">
                  <input
                    type="text"
                    value={userQueryInput}
                    onChange={(e) => setUserQueryInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") runSimulatedQueryTrace();
                    }}
                    placeholder="Test a normal user prompt…"
                    className="w-full rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#182032] px-2.5 py-1 text-[11px] text-[#111827] dark:text-white outline-none focus:border-[#4285F4]"
                  />
                  <button
                    type="button"
                    onClick={() => runSimulatedQueryTrace()}
                    title="Trace prompt across live canvas"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-r from-[#4285F4] to-[#EC4899] text-white hover:opacity-90 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {QUICK_USER_PROMPTS.map((qp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => runSimulatedQueryTrace(qp)}
                    className="rounded-full bg-white dark:bg-white/[0.06] border border-[#DCE3EE] dark:border-white/10 px-2 py-0.5 text-[10px] font-medium text-[#444746] dark:text-[#C4C7C5] hover:border-[#4285F4] truncate max-w-full cursor-pointer"
                  >
                    {qp.slice(0, 34)}…
                  </button>
                ))}
              </div>

              {activeTrace && (
                <div className="rounded-lg bg-white/95 dark:bg-[#0B1120] border border-[#DCE3EE] dark:border-white/10 p-2 text-[10.5px] space-y-1">
                  <div className="flex items-center justify-between font-bold text-[#111827] dark:text-white">
                    <span>{activeTrace.agentName}</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {activeTrace.modeLabel}
                    </span>
                  </div>
                  {activeTrace.steps.map((st, idx) => (
                    <div
                      key={idx}
                      className="text-[#444746] dark:text-[#C4C7C5] leading-snug"
                    >
                      {idx + 1}. {st}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Needs-You HITL Review Queue */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#5F6368] dark:text-[#9AA0A6]">
                <span>Needs-You Approvals ({snapshot.pendingReviews.length})</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  +Quality boost
                </span>
              </div>
              {snapshot.pendingReviews.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-white/15 py-3 text-center text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                  Queue clear · all workflows auto-verified
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-[126px] overflow-y-auto">
                  {snapshot.pendingReviews.slice(0, 2).map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-[#DCE3EE] dark:border-white/10 bg-[#F8FAFD] dark:bg-white/[0.03] p-2 text-[10.5px]"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-[#111827] dark:text-white">
                        <span>
                          {rev.department} · {rev.sourceLabel}
                        </span>
                        <span className="text-amber-600 dark:text-amber-400 tabular-nums">
                          {rev.confidence}% conf
                        </span>
                      </div>
                      <div className="text-[#444746] dark:text-[#C4C7C5] truncate mt-0.5">
                        {rev.proposedAction}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleResolveReview(rev, "approve")}
                          className="rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[10px] font-semibold hover:bg-emerald-700 cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveReview(rev, "fix")}
                          className="rounded-full border border-[#DCE3EE] dark:border-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F1F5F9] dark:hover:bg-white/10 cursor-pointer"
                        >
                          Correct Rule
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live Ops & User Event Stream */}
            <div className="rounded-xl border border-[#DCE3EE] dark:border-white/10 bg-[#0B1120] text-slate-200 p-2 text-[10.5px] font-mono max-h-[86px] overflow-y-auto space-y-1">
              {snapshot.logs.slice(0, 6).map((log) => (
                <div key={log.id} className="truncate">
                  <span className="text-slate-500">D{log.day}</span>{" "}
                  <span
                    className={cn(
                      "font-bold",
                      log.tone === "blue" && "text-sky-400",
                      log.tone === "emerald" && "text-emerald-400",
                      log.tone === "pink" && "text-pink-400",
                      log.tone === "violet" && "text-violet-400",
                      log.tone === "amber" && "text-amber-400"
                    )}
                  >
                    [{log.category}]
                  </span>{" "}
                  <span>{log.message}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Live Ontology Types & Telemetry Charts ─────────────────────── */}
        <div className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/95 dark:bg-[#111727]/95 p-3 shadow-2xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6] mr-1">
              Active EKG Ontology ({snapshot.unlockedOntologies.length})
            </span>
            {snapshot.unlockedOntologies.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-gradient-to-r from-[#E8F0FE] to-[#FCE8F3] dark:from-[#4285F4]/20 dark:to-[#EC4899]/20 border border-[#D2E3FC] dark:border-white/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1967D2] dark:text-[#E9D5FF]"
              >
                {tag}
              </span>
            ))}
          </div>
          <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
            {realModelOptions.length} live LLM models available
          </span>
        </div>

        <TelemetryCharts
          history={snapshot.history}
          baseline={snapshot.baselineHistory}
        />
      </div>
    </div>
  );
}
