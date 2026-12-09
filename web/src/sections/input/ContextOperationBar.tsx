"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Scale,
  Target,
  Zap,
} from "lucide-react";
import { LlmManager } from "@/lib/hooks";
import { useCurrentAgentLLMProviders } from "@/lib/languageModels/hooks";
import { MinimalAgent } from "@/lib/agents/types";
import { ProjectFile } from "@/app/app/projects/projectsService";
import { useCurrentMessageHistory } from "@/app/app/stores/useChatSessionStore";
import {
  buildStrategyRecommendations,
  ContextBreakdown,
  estimateCostForCandidate,
  extractAvailableModelCandidates,
  formatTokenCount,
  ModelCandidate,
} from "./modelEconomics";
import { cn } from "@opal/utils";

const STORAGE_KEY = "qcore_context_bar_expanded";

interface ContextOperationBarProps {
  message: string;
  llmManager: LlmManager;
  selectedAgent: MinimalAgent | undefined;
  attachedFiles: ProjectFile[];
  sessionFileTokenCount: number;
  availableContextTokens: number;
  isNewSession: boolean;
  isStreaming?: boolean;
}

export default function ContextOperationBar({
  message,
  llmManager,
  selectedAgent,
  attachedFiles,
  sessionFileTokenCount,
  availableContextTokens,
  isNewSession,
  isStreaming = false,
}: ContextOperationBarProps) {
  const messageHistory = useCurrentMessageHistory();
  const { llmProviders: agentProviders, isLoading: isLoadingAgentProviders } =
    useCurrentAgentLLMProviders();
  const effectiveProviders = llmManager.llmProviders ?? agentProviders;
  const isProvidersLoading =
    llmManager.isLoadingProviders && isLoadingAgentProviders;
  const [expanded, setExpanded] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "true") {
        setExpanded(true);
      } else if (saved === "false") {
        setExpanded(false);
      } else {
        setExpanded(isNewSession);
      }
    } catch {
      setExpanded(isNewSession);
    }
  }, [isNewSession]);

  const toggleExpanded = () => {
    setExpanded((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const currentModelName =
    llmManager.currentLlm.modelName || "Workspace Router";

  const breakdown: ContextBreakdown = useMemo(() => {
    const toolOverhead = (selectedAgent?.tools?.length ?? 0) * 240;
    const baseSystemTokens = 950 + toolOverhead;

    // Estimate prior turn context inside active conversations
    let historyTokens = 0;
    for (const msg of messageHistory) {
      historyTokens += Math.max(12, Math.ceil((msg.message?.length ?? 0) / 4));
    }

    const userMessageTokens = message.trim()
      ? Math.max(1, Math.ceil(message.trim().length / 4))
      : 0;

    const fileTokens =
      sessionFileTokenCount > 0
        ? sessionFileTokenCount
        : attachedFiles.length * 650;

    const cachedTokens =
      messageHistory.length > 0 ? Math.round(baseSystemTokens * 0.65) : 0;

    const answerMinTokens = 400;
    const answerMaxTokens = 1200;

    return {
      systemAndToolsTokens: baseSystemTokens,
      historyTokens,
      userMessageTokens,
      fileTokens,
      cachedTokens,
      answerMinTokens,
      answerMaxTokens,
      totalInputTokens:
        baseSystemTokens + historyTokens + userMessageTokens + fileTokens,
      contextLimit: Math.max(availableContextTokens || 32768, 8192),
    };
  }, [
    selectedAgent?.tools?.length,
    messageHistory,
    message,
    sessionFileTokenCount,
    attachedFiles.length,
    availableContextTokens,
  ]);

  const candidates = useMemo(
    () =>
      extractAvailableModelCandidates(
        effectiveProviders,
        llmManager.currentLlm
      ),
    [effectiveProviders, llmManager.currentLlm]
  );

  const activeCandidate = useMemo(() => {
    return (
      candidates.find(
        (c) =>
          c.modelName === currentModelName &&
          (!llmManager.currentLlm.name ||
            c.providerName === llmManager.currentLlm.name)
      ) ?? candidates[0]
    );
  }, [candidates, currentModelName, llmManager.currentLlm.name]);

  const activeCost = useMemo(() => {
    if (!activeCandidate) {
      return {
        lowUsd: 0,
        highUsd: 0,
        formattedRange: "$0.000",
        formattedSingle: "$0.000",
        savePct: 0,
      };
    }
    return estimateCostForCandidate(activeCandidate, breakdown);
  }, [activeCandidate, breakdown]);

  const recommendations = useMemo(
    () =>
      buildStrategyRecommendations(
        candidates,
        breakdown,
        activeCost.highUsd
      ),
    [candidates, breakdown, activeCost.highUsd]
  );

  const balancedRec = recommendations.find((r) => r.strategy === "balanced");
  const fastestRec = recommendations.find((r) => r.strategy === "fastest");
  const accurateRec = recommendations.find((r) => r.strategy === "accurate");

  const handleSelectCandidate = (candidate: ModelCandidate) => {
    llmManager.updateCurrentLlm({
      name: candidate.providerName,
      provider: candidate.providerDisplay,
      modelName: candidate.modelName,
    });
  };

  // Segmented bar proportions normalized against visible budget span
  const totalWithAnswer =
    breakdown.totalInputTokens + breakdown.answerMaxTokens;
  const barScaleDenom = Math.max(totalWithAnswer * 1.45, 4500);
  const sysPct = Math.min(
    72,
    Math.max(
      12,
      Math.round(
        ((breakdown.systemAndToolsTokens + breakdown.historyTokens) /
          barScaleDenom) *
          100
      )
    )
  );
  const msgPct =
    breakdown.userMessageTokens > 0
      ? Math.max(2, Math.round((breakdown.userMessageTokens / barScaleDenom) * 100))
      : 0;
  const filePct =
    breakdown.fileTokens > 0
      ? Math.max(2, Math.round((breakdown.fileTokens / barScaleDenom) * 100))
      : 0;
  const cachePct =
    breakdown.cachedTokens > 0
      ? Math.max(2, Math.round((breakdown.cachedTokens / barScaleDenom) * 100))
      : 0;
  const ansPct = Math.max(
    8,
    Math.min(24, Math.round((breakdown.answerMaxTokens / barScaleDenom) * 100))
  );

  const isBalancedSameAsCheapest =
    balancedRec &&
    recommendations[1] &&
    balancedRec.candidate.key === recommendations[1].candidate.key;

  const isActiveModel = (cand: ModelCandidate) =>
    cand.modelName === currentModelName &&
    (!llmManager.currentLlm.name || cand.providerName === llmManager.currentLlm.name);

  const isCompactChat = !isNewSession && !expanded;

  return (
    <div
      {...(isStreaming ? { inert: true } : {})}
      className={cn(
        "w-full flex flex-col transition-all duration-200 ease-in-out overflow-hidden",
        isStreaming
          ? "max-h-0 opacity-0 pt-0 gap-0 pointer-events-none"
          : isCompactChat
            ? "max-h-20 opacity-100 pt-1.5 gap-1"
            : "max-h-[900px] opacity-100 pt-2 gap-2"
      )}
    >
      {/* Top Segmented Context & Token Budget Meter */}
      <div
        className={cn(
          "w-full rounded-full bg-[#E8E5DC] dark:bg-white/10 overflow-hidden flex items-center gap-[1px] transition-all duration-150",
          isCompactChat ? "h-1" : "h-1.5"
        )}
        title={`Total context: ~${formatTokenCount(breakdown.totalInputTokens)} input tokens`}
      >
        <span
          className="h-full bg-[#1D4ED8] transition-all duration-200"
          style={{ width: `${sysPct}%` }}
        />
        {msgPct > 0 && (
          <span
            className="h-full bg-[#7C3AED] transition-all duration-200"
            style={{ width: `${msgPct}%` }}
          />
        )}
        {filePct > 0 && (
          <span
            className="h-full bg-[#EC4899] transition-all duration-200"
            style={{ width: `${filePct}%` }}
          />
        )}
        {cachePct > 0 && (
          <span
            className="h-full bg-[#10B981] transition-all duration-200"
            style={{ width: `${cachePct}%` }}
          />
        )}
        <span
          className="h-full bg-[#CBD5E1] dark:bg-white/30 transition-all duration-200"
          style={{ width: `${ansPct}%` }}
        />
      </div>

      {/* Compact Telemetry & Strategy Pills Row */}
      {isCompactChat ? (
        <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-text-03">
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span className="font-mono">
              ~{formatTokenCount(breakdown.totalInputTokens)} tokens
            </span>
            <span>·</span>
            <span className="font-medium text-text-04 truncate">
              {activeCandidate?.isLocal
                ? "Local · Free"
                : `about ${activeCost.formattedRange}`}
            </span>
            {balancedRec && (
              <>
                <span className="hidden sm:inline">·</span>
                <button
                  type="button"
                  onClick={() => handleSelectCandidate(balancedRec.candidate)}
                  className="hidden sm:inline-flex items-center gap-1 text-[#272EB8] dark:text-[#A5ADFF] hover:underline cursor-pointer truncate"
                >
                  <Scale className="h-3 w-3 shrink-0" />
                  <span className="truncate">
                    {balancedRec.candidate.displayName}
                  </span>
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={toggleExpanded}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-text-03 hover:text-text-05 transition-colors cursor-pointer shrink-0"
          >
            <span>Model & context</span>
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>
      ) : (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Token & Cost Summary Pill */}
          <button
            type="button"
            onClick={toggleExpanded}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E3DA] dark:border-border-01 bg-white/90 dark:bg-background-neutral-00/80 px-2.5 py-1 text-[11px] text-text-04 hover:border-[#343CED]/40 transition-colors cursor-pointer"
          >
            <span className="font-mono text-text-03">
              ~{formatTokenCount(breakdown.totalInputTokens)} tokens
            </span>
            <span className="font-semibold text-text-05">
              {activeCandidate?.isLocal
                ? "Local · Free"
                : `about ${activeCost.formattedRange}`}
            </span>
          </button>

          {/* Balanced / Cheapest Pill */}
          {balancedRec && (
            <button
              type="button"
              onClick={() => handleSelectCandidate(balancedRec.candidate)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors cursor-pointer",
                isActiveModel(balancedRec.candidate)
                  ? "border-[#343CED] bg-[#ECEEFF] text-[#1E3A8A] dark:bg-[#23295E] dark:text-[#A5ADFF]"
                  : "border-[#C7D2FE] dark:border-[#343CED]/40 bg-[#F5F7FF] dark:bg-[#1B2040] text-[#272EB8] dark:text-[#A5ADFF] hover:bg-[#ECEEFF]"
              )}
            >
              <Scale className="h-3 w-3 shrink-0" />
              <span className="font-semibold">
                Balanced{isBalancedSameAsCheapest ? " · Cheapest" : ""}
              </span>
              <span className="text-text-05 dark:text-white font-semibold truncate max-w-[140px]">
                · {balancedRec.candidate.displayName}
              </span>
              {balancedRec.cost.savePct > 0 && (
                <span className="font-medium">
                  · {balancedRec.candidate.isLocal ? "free" : `save ${balancedRec.cost.savePct}%`}
                </span>
              )}
            </button>
          )}

          {/* Fastest Pill */}
          {fastestRec && (
            <button
              type="button"
              onClick={() => handleSelectCandidate(fastestRec.candidate)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors cursor-pointer",
                isActiveModel(fastestRec.candidate)
                  ? "border-[#343CED] bg-[#ECEEFF] text-[#1E3A8A] dark:bg-[#23295E] dark:text-[#A5ADFF]"
                  : "border-[#C7D2FE] dark:border-[#343CED]/40 bg-[#F5F7FF] dark:bg-[#1B2040] text-[#272EB8] dark:text-[#A5ADFF] hover:bg-[#ECEEFF]"
              )}
            >
              <Zap className="h-3 w-3 shrink-0" />
              <span className="font-semibold">Fastest</span>
              <span className="text-text-05 dark:text-white font-semibold truncate max-w-[130px]">
                · {fastestRec.candidate.displayName}
              </span>
              <span>· ~{fastestRec.candidate.latencySec} s</span>
            </button>
          )}

          {/* Most Accurate Pill */}
          {accurateRec && (
            <button
              type="button"
              onClick={() => handleSelectCandidate(accurateRec.candidate)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors cursor-pointer",
                isActiveModel(accurateRec.candidate)
                  ? "border-[#343CED] bg-[#ECEEFF] text-[#1E3A8A] dark:bg-[#23295E] dark:text-[#A5ADFF]"
                  : "border-[#C7D2FE] dark:border-[#343CED]/40 bg-[#F5F7FF] dark:bg-[#1B2040] text-[#272EB8] dark:text-[#A5ADFF] hover:bg-[#ECEEFF]"
              )}
            >
              <Target className="h-3 w-3 shrink-0" />
              <span className="font-semibold">Most accurate</span>
              <span className="text-text-05 dark:text-white font-semibold truncate max-w-[150px]">
                · {accurateRec.candidate.displayName}
              </span>
              <span className="font-mono text-[10px]">
                · {accurateRec.candidate.accuracyScore}%
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={toggleExpanded}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-text-03 hover:text-text-05 transition-colors cursor-pointer shrink-0 ml-auto"
        >
          <span>{expanded ? "Hide details" : "Show details"}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
      )}

      {/* Expanded Two-Column Context & Model Switcher Drawer */}
      {expanded && (
        <div className="rounded-16 border border-[#E6E3DA] dark:border-border-01 bg-white/95 dark:bg-background-neutral-00/90 backdrop-blur-md p-4 shadow-xs grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left Column: Live Token & Cost Estimate Breakdown */}
          <div className="flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-2.5">
              <h3 className="text-xs font-semibold text-text-05">
                Estimate for{" "}
                <span className="font-mono">{activeCandidate?.displayName || currentModelName}</span>
              </h3>

              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-text-03">
                    <span className="h-2 w-2 rounded-full bg-[#1D4ED8] shrink-0" />
                    <span>
                      {messageHistory.length > 0
                        ? "Chat history & tools"
                        : "New chat (instructions and tools)"}
                    </span>
                  </span>
                  <span className="font-mono font-medium text-text-05">
                    {formatTokenCount(
                      breakdown.systemAndToolsTokens + breakdown.historyTokens
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-text-03">
                    <span className="h-2 w-2 rounded-full bg-[#7C3AED] shrink-0" />
                    <span>Your message</span>
                  </span>
                  <span className="font-mono font-medium text-text-05">
                    {breakdown.userMessageTokens}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-text-03">
                    <span className="h-2 w-2 rounded-full bg-[#EC4899] shrink-0" />
                    <span>Files ({attachedFiles.length})</span>
                  </span>
                  <span className="font-mono font-medium text-text-05">
                    {formatTokenCount(breakdown.fileTokens)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-text-03">
                    <span className="h-2 w-2 rounded-full bg-[#10B981] shrink-0" />
                    <span>Reused from cache</span>
                  </span>
                  <span className="font-mono font-medium text-text-05">
                    {formatTokenCount(breakdown.cachedTokens)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-text-03">
                    <span className="h-2 w-2 rounded-full bg-[#CBD5E1] shrink-0" />
                    <span>Answer (typical to long)</span>
                  </span>
                  <span className="font-mono font-medium text-text-05">
                    {breakdown.answerMinTokens} –{" "}
                    {formatTokenCount(breakdown.answerMaxTokens)}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-[#E6E3DA] dark:border-border-01 pt-2.5 flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-semibold text-text-05">
                <span>Estimate</span>
                <span className="font-mono">{activeCost.formattedRange}</span>
              </div>
              <p className="text-[11px] text-text-03">
                A rough estimate based on active prompt context. Window limit:{" "}
                <span className="font-mono">
                  {formatTokenCount(breakdown.contextLimit)}
                </span>
                .
              </p>
            </div>
          </div>

          {/* Right Column: Switch Model for This Message */}
          <div className="flex flex-col gap-2.5">
            <h3 className="text-xs font-semibold text-text-05">
              Switch model for this message
            </h3>

            <div className="flex flex-col gap-1.5">
              {recommendations.length === 0 && isProvidersLoading && (
                <div className="rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-[#FAF9F6] dark:bg-background-tint-01 px-3 py-3 text-xs text-text-03 animate-pulse">
                  Loading configured workspace models...
                </div>
              )}
              {recommendations.map((rec) => {
                const selected = isActiveModel(rec.candidate);
                const StrategyIcon =
                  rec.strategy === "balanced"
                    ? Scale
                    : rec.strategy === "cheapest"
                      ? Coins
                      : rec.strategy === "fastest"
                        ? Zap
                        : Target;

                return (
                  <button
                    key={`${rec.strategy}-${rec.candidate.key}`}
                    type="button"
                    data-testid="context-strategy-card"
                    onClick={() => handleSelectCandidate(rec.candidate)}
                    className={cn(
                      "w-full rounded-12 border px-3 py-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3",
                      selected
                        ? "border-[#343CED] bg-[#F5F7FF] dark:bg-[#1B2040] ring-1 ring-[#343CED]/30"
                        : "border-transparent bg-[#F5F7FF]/70 dark:bg-background-tint-01 hover:border-[#343CED]/40 hover:bg-[#ECEEFF]/60"
                    )}
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <StrategyIcon className="h-3 w-3 text-[#272EB8] dark:text-[#8B94FF] shrink-0" />
                        <span className="text-[11px] font-semibold text-[#272EB8] dark:text-[#8B94FF]">
                          {rec.label}
                        </span>
                        {rec.recommended && (
                          <span className="rounded-full border border-[#343CED]/35 bg-white dark:bg-background-neutral-00 px-1.5 py-[1px] text-[10px] font-medium text-[#272EB8] dark:text-[#8B94FF]">
                            recommended
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-text-05 truncate">
                        {rec.candidate.displayName}
                      </span>
                    </div>

                    <span className="text-[11px] font-mono text-text-03 shrink-0 text-right">
                      {rec.candidate.isLocal
                        ? `$0.000 · ~${rec.candidate.latencySec} s`
                        : `${rec.cost.formattedSingle}${
                            rec.cost.savePct > 0
                              ? ` · save ${rec.cost.savePct}%`
                              : ""
                          } · ~${rec.candidate.latencySec} s${
                            rec.strategy === "accurate"
                              ? ` · ${rec.candidate.accuracyScore}% accuracy`
                              : ""
                          }`}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-text-03">
              Speed and model metrics reflect your workspace&apos;s configured LLM
              providers.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
