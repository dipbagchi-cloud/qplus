"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  Check,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { useUser } from "@/providers/UserProvider";
import useChatSessions from "@/hooks/useChatSessions";
import { useProjectsContext } from "@/lib/projects/providers";
import { useAgents } from "@/lib/agents/hooks";
import useShareableGroups from "@/hooks/useShareableGroups";
import { useSettings } from "@/lib/settings/hooks";
import { useLanguageModels } from "@/lib/languageModels/hooks";
import { UserPersonalization } from "@/lib/types";
import { toast } from "@opal/layouts";
import { cn } from "@opal/utils";
import PersonaMindMap from "./PersonaMindMap";
import KnowledgeBrainGraph from "./KnowledgeBrainGraph";
import {
  buildKnowledgeBrain,
  buildUsageTelemetry,
  deriveDisplayName,
  deriveDomainOrg,
} from "./personaGraphBuilder";

type UsageMetricTab = "requests" | "tokens" | "sessions";
type KnowledgeViewTab = "persona" | "brain";

export default function MyPersonaDashboard() {
  const { user, isAdmin, refreshUser, updateUserPersonalization } = useUser();
  const settings = useSettings();
  const { chatSessions, refreshChatSessions } = useChatSessions();
  const { projects, allRecentFiles, fetchProjects } = useProjectsContext();
  const { agents } = useAgents();
  const { data: shareableGroups, refreshShareableGroups } =
    useShareableGroups();
  const { llmProviders, defaultText } = useLanguageModels();

  const [usageTab, setUsageTab] = useState<UsageMetricTab>("requests");
  const [knowledgeView, setKnowledgeView] =
    useState<KnowledgeViewTab>("persona");
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);
  const [showAllGroups, setShowAllGroups] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(() =>
    new Date().toLocaleString()
  );

  // Quick Profile & Memory Editor state
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("");
  const [newMemoryText, setNewMemoryText] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const defaultProviderModel = useMemo(() => {
    if (defaultText?.model_name) return defaultText.model_name;
    const providers = Array.isArray(llmProviders) ? llmProviders : [];
    const first = providers[0];
    return (
      first?.model_configurations?.find((m) => m.is_enabled)?.name ??
      first?.model_configurations?.[0]?.name ??
      null
    );
  }, [defaultText, llmProviders]);

  const usage = useMemo(
    () => buildUsageTelemetry(chatSessions, user, defaultProviderModel),
    [chatSessions, user, defaultProviderModel]
  );

  const groups = Array.isArray(shareableGroups) ? shareableGroups : [];
  const brain = useMemo(
    () =>
      buildKnowledgeBrain({
        user,
        appName: settings.appName,
        chatSessions,
        projects,
        recentFiles: allRecentFiles,
        agents,
        groups,
        modelShares: usage.modelShares,
      }),
    [
      user,
      settings.appName,
      chatSessions,
      projects,
      allRecentFiles,
      agents,
      groups,
      usage.modelShares,
    ]
  );

  const displayName = deriveDisplayName(user);
  const orgName = deriveDomainOrg(user, settings.appName);
  const roleLabel =
    user?.personalization?.role?.trim() ||
    (isAdmin ? "Admin" : "Workspace Member");
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const handleRefreshAll = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        refreshUser(),
        refreshChatSessions(),
        fetchProjects(),
        refreshShareableGroups(),
      ]);
      setLastSyncedAt(new Date().toLocaleString());
      toast.success("Persona & knowledge graph synced from live workspace data");
    } catch {
      toast.error("Could not refresh all persona sources");
    } finally {
      setIsRefreshing(false);
    }
  }, [refreshUser, refreshChatSessions, fetchProjects, refreshShareableGroups]);

  const currentPersonalization = useCallback((): UserPersonalization => {
    return {
      name: user?.personalization?.name ?? "",
      preferred_name: user?.personalization?.preferred_name ?? "",
      search_past_chats: user?.personalization?.search_past_chats ?? true,
      role: user?.personalization?.role ?? "",
      memories: [...(user?.personalization?.memories ?? [])],
      use_memories: user?.personalization?.use_memories ?? true,
      enable_memory_tool: user?.personalization?.enable_memory_tool ?? true,
      user_preferences: user?.personalization?.user_preferences ?? "",
    };
  }, [user]);

  const handleToggleLearning = useCallback(async () => {
    const base = currentPersonalization();
    const nextState = !base.use_memories;
    try {
      await updateUserPersonalization({
        ...base,
        use_memories: nextState,
      });
      toast.success(
        nextState
          ? "Knowledge brain learning resumed"
          : "Knowledge brain learning paused"
      );
    } catch {
      toast.error("Failed to update learning preference");
    }
  }, [currentPersonalization, updateUserPersonalization]);

  const handleClearMemories = useCallback(async () => {
    const base = currentPersonalization();
    try {
      await updateUserPersonalization({
        ...base,
        memories: [],
      });
      setLastSyncedAt(new Date().toLocaleString());
      toast.success("Cleared saved personal memories from your brain");
    } catch {
      toast.error("Failed to clear personal memories");
    }
  }, [currentPersonalization, updateUserPersonalization]);

  const openEditor = () => {
    setEditName(user?.personalization?.name ?? displayName);
    setEditRole(user?.personalization?.role ?? "");
    setNewMemoryText("");
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const base = currentPersonalization();
      // Memories are files that the assistant keeps; a fact the user types
      // goes into the free-text preferences instead.
      const newFact = newMemoryText.trim();
      const updatedPreferences = newFact
        ? [base.user_preferences.trim(), newFact].filter(Boolean).join("\n")
        : base.user_preferences;
      await updateUserPersonalization({
        ...base,
        name: editName.trim(),
        role: editRole.trim(),
        user_preferences: updatedPreferences,
      });
      setEditingProfile(false);
      setNewMemoryText("");
      setLastSyncedAt(new Date().toLocaleString());
      toast.success("Persona profile updated");
    } catch {
      toast.error("Failed to save persona profile");
    } finally {
      setSavingProfile(false);
    }
  };

  // Membership pills: combine groups + projects
  const workspaceAffiliations = useMemo(() => {
    const items: string[] = [
      ...groups.map((g) => g.name),
      ...projects.map((p) => `Project: ${p.name}`),
    ];
    return items;
  }, [groups, projects]);

  const visibleAffiliations = showAllGroups
    ? workspaceAffiliations
    : workspaceAffiliations.slice(0, 9);

  // Daily Bar Chart Values
  const chartValues = usage.dailySeries.map((pt) => {
    if (usageTab === "requests") return pt.requests;
    if (usageTab === "tokens") return pt.estimatedTokens;
    return pt.sessions;
  });
  const maxVal = Math.max(1, ...chartValues);
  const hoveredDay = usage.dailySeries.find((d) => d.dateKey === hoveredDayKey);

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      {/* Page Title Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-text-05">
            My persona
          </h1>
          <p className="inline-flex items-center gap-1.5 text-xs text-text-03">
            <Lock className="h-3.5 w-3.5 text-[#0B875B] shrink-0" />
            <span>
              What q.core knows about you from your workspace profile, activity,
              and saved memory. Only you can see this page.
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openEditor}
            className="inline-flex items-center gap-1.5 rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 hover:bg-[#F5F3EC] dark:hover:bg-background-tint-02 px-3 py-1.5 text-xs font-semibold text-text-04 transition-colors cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Persona</span>
          </button>
          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 hover:bg-[#F5F3EC] dark:hover:bg-background-tint-02 px-3 py-1.5 text-xs font-semibold text-text-05 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Section 1: Identity & Workspace Context Card */}
      <section className="rounded-20 border border-[#E6E3DA] dark:border-border-01 bg-white/92 dark:bg-background-neutral-00/85 backdrop-blur-md p-5 sm:p-6 shadow-xs flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#141414] dark:bg-[#343CED] text-white text-sm font-semibold ring-2 ring-[#343CED]/20">
              {initials || "Q"}
            </div>
            <div className="flex flex-col">
              <h2 className="text-base font-semibold text-text-05">
                {displayName}
              </h2>
              <p className="text-xs text-text-03">
                {roleLabel} &middot; {orgName}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#343CED]/8 text-[#343CED] dark:text-[#8B94FF] px-3 py-1 text-[11px] font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0B875B]" />
            {user?.personalization?.use_memories !== false
              ? "Memory Learning On"
              : "Memory Learning Paused"}
          </span>
        </div>

        {/* Inline Edit Drawer */}
        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-16 border border-[#E6E3DA] dark:border-border-01 bg-[#FAF9F6] dark:bg-background-tint-01 p-4 flex flex-col gap-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-text-04">
                <span>Display Name</span>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 px-3 py-1.5 text-xs text-text-05"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-text-04">
                <span>Role / Title</span>
                <input
                  type="text"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  placeholder="e.g. Delivery Manager - AI"
                  className="rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 px-3 py-1.5 text-xs text-text-05"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-medium text-text-04">
              <span>Add a Preference for the Assistant (optional)</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newMemoryText}
                  onChange={(e) => setNewMemoryText(e.target.value)}
                  placeholder="e.g. Prefer concise architecture tables and executive summaries"
                  className="flex-1 rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 px-3 py-1.5 text-xs text-text-05"
                />
              </div>
            </label>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="inline-flex items-center gap-1 rounded-12 border border-border-01 bg-white dark:bg-background-neutral-00 px-3 py-1.5 text-xs font-semibold text-text-04 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1 rounded-12 bg-[#343CED] hover:bg-[#272EB8] text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{savingProfile ? "Saving..." : "Save Persona"}</span>
              </button>
            </div>
          </form>
        )}

        {/* Structured 3-Column Identity Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3 text-xs">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-text-03">Email</span>
            <span className="font-medium text-text-05 truncate">
              {user?.email ?? "—"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-text-03">Role</span>
            <span className="font-medium text-text-05 truncate">
              {roleLabel}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-text-03">Team / Access Level</span>
            <span className="font-medium text-text-05 truncate">
              {user?.team_name && user.team_name !== "public"
                ? user.team_name
                : isAdmin
                  ? "Admin"
                  : "Standard"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-text-03">Organisation</span>
            <span className="font-medium text-text-05 truncate">{orgName}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-text-03">Preferred Mode</span>
            <span className="font-medium text-text-05 truncate">
              {user?.preferences?.default_app_mode ?? "AUTO"}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-text-03">Active Model</span>
            <span className="font-medium font-mono text-text-05 truncate">
              {user?.preferences?.default_model ||
                defaultProviderModel ||
                "Auto Router"}
            </span>
          </div>
        </div>

        {/* Workspace Groups & Projects Grid */}
        {workspaceAffiliations.length > 0 && (
          <div className="flex flex-col gap-2 pt-1 border-t border-[#E6E3DA]/70 dark:border-border-01">
            <span className="text-[11px] font-medium text-text-03">
              Groups &amp; Projects ({workspaceAffiliations.length})
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs text-text-05">
              {visibleAffiliations.map((item) => (
                <span key={item} className="truncate font-medium">
                  {item}
                </span>
              ))}
            </div>
            {workspaceAffiliations.length > 9 && (
              <button
                type="button"
                onClick={() => setShowAllGroups((v) => !v)}
                className="self-start text-xs font-semibold text-[#343CED] hover:underline cursor-pointer"
              >
                {showAllGroups ? "Show less" : `Show all (${workspaceAffiliations.length})`}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Your Usage (Requests / Tokens / Sessions over 30 days) */}
      <section className="rounded-20 border border-[#E6E3DA] dark:border-border-01 bg-white/92 dark:bg-background-neutral-00/85 backdrop-blur-md p-5 sm:p-6 shadow-xs flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text-05">Your usage</h2>
          <span className="text-[11px] text-text-03">Last 30 days</span>
        </div>

        {/* 4 Summary Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-12 bg-[#F5F3EC]/80 dark:bg-background-tint-01 border border-[#E6E3DA]/80 dark:border-border-01 px-4 py-3">
            <span className="block text-[11px] text-text-03">Requests (Est.)</span>
            <span className="block text-xl font-semibold font-mono text-text-05 mt-0.5">
              {usage.totalRequests}
            </span>
          </div>
          <div className="rounded-12 bg-[#F5F3EC]/80 dark:bg-background-tint-01 border border-[#E6E3DA]/80 dark:border-border-01 px-4 py-3">
            <span className="block text-[11px] text-text-03">Tokens (Est.)</span>
            <span className="block text-xl font-semibold font-mono text-text-05 mt-0.5">
              {usage.estimatedTokens >= 1000
                ? `${(usage.estimatedTokens / 1000).toFixed(1)}k`
                : usage.estimatedTokens}
            </span>
          </div>
          <div className="rounded-12 bg-[#F5F3EC]/80 dark:bg-background-tint-01 border border-[#E6E3DA]/80 dark:border-border-01 px-4 py-3">
            <span className="block text-[11px] text-text-03">Conversations</span>
            <span className="block text-xl font-semibold font-mono text-text-05 mt-0.5">
              {usage.totalSessions}
            </span>
          </div>
          <div className="rounded-12 bg-[#F5F3EC]/80 dark:bg-background-tint-01 border border-[#E6E3DA]/80 dark:border-border-01 px-4 py-3">
            <span className="block text-[11px] text-text-03">Active days</span>
            <span className="block text-xl font-semibold font-mono text-text-05 mt-0.5">
              {usage.activeDays}
            </span>
          </div>
        </div>

        {/* Per Day Header & Metric Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs font-medium text-text-04">
            Per day{" "}
            {hoveredDay && (
              <span className="ml-2 text-text-03 font-mono text-[11px]">
                &middot; {hoveredDay.label}: {hoveredDay.requests} req /{" "}
                {hoveredDay.sessions} chat(s)
              </span>
            )}
          </span>
          <div className="inline-flex items-center rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-[#FAF9F6] dark:bg-background-tint-01 p-0.5">
            {(
              [
                { id: "requests", label: "Requests" },
                { id: "tokens", label: "Tokens" },
                { id: "sessions", label: "Sessions" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setUsageTab(tab.id)}
                className={cn(
                  "rounded-08 px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                  usageTab === tab.id
                    ? "bg-[#343CED] text-white"
                    : "text-text-03 hover:text-text-05"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 30-Day Bar Chart */}
        <div className="w-full pt-2">
          <div className="h-36 flex items-end gap-1 border-b border-[#E6E3DA] dark:border-border-01 pb-1">
            {usage.dailySeries.map((day, idx) => {
              const val = chartValues[idx] ?? 0;
              const pct = val > 0 ? Math.max(8, Math.round((val / maxVal) * 100)) : 2;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  title={`${day.label}: ${day.requests} requests, ${day.sessions} sessions`}
                  onMouseEnter={() => setHoveredDayKey(day.dateKey)}
                  onMouseLeave={() => setHoveredDayKey(null)}
                  className="flex-1 h-full flex items-end group cursor-pointer"
                >
                  <span
                    className={cn(
                      "w-full rounded-t-[4px] transition-all",
                      val > 0
                        ? "bg-[#343CED] group-hover:bg-[#141414] dark:group-hover:bg-[#8B94FF]"
                        : "bg-[#E6E3DA]/55 dark:bg-white/10"
                    )}
                    style={{ height: `${pct}%` }}
                  />
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] text-text-03 mt-1.5 font-mono">
            <span>{usage.dailySeries[0]?.label}</span>
            <span>{usage.dailySeries[14]?.label}</span>
            <span>{usage.dailySeries[29]?.label}</span>
          </div>
        </div>

        {/* Models Distribution Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-[11px] text-text-03">Models</span>
          {usage.modelShares.map((ms) => (
            <span
              key={ms.model}
              className="inline-flex items-center gap-1 rounded-full border border-[#E6E3DA] dark:border-border-01 bg-[#FAF9F6] dark:bg-background-tint-01 px-2.5 py-0.5 text-[11px] font-mono text-text-04"
            >
              <span>{ms.model}</span>
              <span className="font-semibold text-[#343CED] dark:text-[#8B94FF]">
                {ms.pct}%
              </span>
            </span>
          ))}
        </div>
      </section>

      {/* Section 3: Your Knowledge Graph (Persona Entity Relations vs My Brain) */}
      <section className="rounded-20 border border-[#E6E3DA] dark:border-border-01 bg-white/92 dark:bg-background-neutral-00/85 backdrop-blur-md p-5 sm:p-6 shadow-xs flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-semibold text-text-05">
              Your knowledge graph
            </h2>
            <p className="text-xs text-text-03">
              {knowledgeView === "persona"
                ? "Select any entity relation node to see where q.core learned it from."
                : "What q.core has learned from your workspace profile, projects, files, and chats. Inspect, export, or forget anytime."}
            </p>
          </div>

          <div className="inline-flex items-center rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-[#FAF9F6] dark:bg-background-tint-01 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setKnowledgeView("persona")}
              className={cn(
                "rounded-08 px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                knowledgeView === "persona"
                  ? "bg-white dark:bg-background-neutral-00 text-[#141414] dark:text-white shadow-2xs border border-[#E6E3DA] dark:border-border-01"
                  : "text-text-03 hover:text-text-05"
              )}
            >
              Persona
            </button>
            <button
              type="button"
              onClick={() => setKnowledgeView("brain")}
              className={cn(
                "rounded-08 px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                knowledgeView === "brain"
                  ? "bg-white dark:bg-background-neutral-00 text-[#141414] dark:text-white shadow-2xs border border-[#E6E3DA] dark:border-border-01"
                  : "text-text-03 hover:text-text-05"
              )}
            >
              My brain
            </button>
          </div>
        </div>

        {knowledgeView === "persona" ? (
          <PersonaMindMap nodes={brain.nodes} edges={brain.edges} />
        ) : (
          <KnowledgeBrainGraph
            nodes={brain.nodes}
            edges={brain.edges}
            learningEnabled={user?.personalization?.use_memories !== false}
            lastLearnedAt={lastSyncedAt}
            isRefreshing={isRefreshing}
            memoriesCount={user?.personalization?.memories?.length ?? 0}
            onToggleLearning={handleToggleLearning}
            onRebuild={handleRefreshAll}
            onClearMemories={handleClearMemories}
          />
        )}
      </section>
    </div>
  );
}
