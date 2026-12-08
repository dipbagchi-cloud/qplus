import { LlmDescriptor } from "@/lib/hooks";
import { LLMProviderDescriptor } from "@/lib/languageModels/types";
import { buildLlmOptions } from "@/lib/languageModels/options";

export interface ModelCandidate {
  key: string;
  providerName: string;
  providerDisplay: string;
  modelName: string;
  displayName: string;
  inputCostPer1M: number; // USD per 1M input tokens
  outputCostPer1M: number; // USD per 1M output tokens
  latencySec: number;
  accuracyScore: number; // 0-100 relative capability estimate
  isLocal: boolean;
  maxInputTokens: number;
}

export interface CostRange {
  lowUsd: number;
  highUsd: number;
  formattedRange: string;
  formattedSingle: string;
  savePct: number;
}

export interface ContextBreakdown {
  systemAndToolsTokens: number;
  historyTokens: number;
  userMessageTokens: number;
  fileTokens: number;
  cachedTokens: number;
  answerMinTokens: number;
  answerMaxTokens: number;
  totalInputTokens: number;
  contextLimit: number;
}

function inferModelStats(
  provider: string,
  modelName: string,
  maxInputTokens?: number | null
): Omit<
  ModelCandidate,
  "key" | "providerName" | "providerDisplay" | "modelName" | "displayName"
> {
  const lowerProvider = provider.toLowerCase();
  const lowerModel = modelName.toLowerCase();

  const isLocal =
    lowerProvider.includes("ollama") ||
    lowerProvider.includes("lm_studio") ||
    lowerProvider.includes("lmstudio") ||
    lowerProvider.includes("vllm") ||
    lowerModel.includes("qwen") && lowerProvider.includes("ollama");

  if (isLocal) {
    const isTiny =
      lowerModel.includes("0.5b") ||
      lowerModel.includes("1.5b") ||
      lowerModel.includes("1b") ||
      lowerModel.includes("3b");
    const isLarge =
      lowerModel.includes("32b") ||
      lowerModel.includes("70b") ||
      lowerModel.includes("72b");
    return {
      inputCostPer1M: 0,
      outputCostPer1M: 0,
      latencySec: isTiny ? 2 : isLarge ? 7 : 4,
      accuracyScore: isTiny ? 64 : isLarge ? 84 : 74,
      isLocal: true,
      maxInputTokens: maxInputTokens ?? 32768,
    };
  }

  if (lowerModel.includes("opus")) {
    return {
      inputCostPer1M: 15,
      outputCostPer1M: 75,
      latencySec: 9,
      accuracyScore: 96,
      isLocal: false,
      maxInputTokens: maxInputTokens ?? 200000,
    };
  }

  if (
    lowerModel.includes("sonnet") ||
    lowerModel.includes("o3") ||
    lowerModel.includes("o1") ||
    lowerModel.includes("gpt-5") && !lowerModel.includes("mini")
  ) {
    return {
      inputCostPer1M: 3,
      outputCostPer1M: 15,
      latencySec: 6,
      accuracyScore: 92,
      isLocal: false,
      maxInputTokens: maxInputTokens ?? 200000,
    };
  }

  if (lowerModel.includes("deepseek") && lowerModel.includes("flash")) {
    return {
      inputCostPer1M: 0.14,
      outputCostPer1M: 0.28,
      latencySec: 5,
      accuracyScore: 81,
      isLocal: false,
      maxInputTokens: maxInputTokens ?? 128000,
    };
  }

  if (lowerModel.includes("flash") || lowerModel.includes("haiku")) {
    return {
      inputCostPer1M: 0.15,
      outputCostPer1M: 0.6,
      latencySec: 3,
      accuracyScore: 80,
      isLocal: false,
      maxInputTokens: maxInputTokens ?? 1000000,
    };
  }

  if (lowerModel.includes("mini") || lowerModel.includes("nano")) {
    return {
      inputCostPer1M: 0.25,
      outputCostPer1M: 1.5,
      latencySec: 4,
      accuracyScore: 84,
      isLocal: false,
      maxInputTokens: maxInputTokens ?? 128000,
    };
  }

  if (lowerModel.includes("pro") || lowerModel.includes("gpt-4o")) {
    return {
      inputCostPer1M: 2.5,
      outputCostPer1M: 10,
      latencySec: 6,
      accuracyScore: 90,
      isLocal: false,
      maxInputTokens: maxInputTokens ?? 128000,
    };
  }

  return {
    inputCostPer1M: 1.0,
    outputCostPer1M: 4.0,
    latencySec: 5,
    accuracyScore: 82,
    isLocal: false,
    maxInputTokens: maxInputTokens ?? 128000,
  };
}

export function extractAvailableModelCandidates(
  providers: LLMProviderDescriptor[] | undefined,
  currentLlm: LlmDescriptor
): ModelCandidate[] {
  const map = new Map<string, ModelCandidate>();

  const options = buildLlmOptions(providers ?? [], currentLlm.modelName || undefined);
  for (const opt of options) {
    const key = `${opt.name}::${opt.modelName}`;
    if (map.has(key)) continue;
    const inferred = inferModelStats(
      opt.provider || "custom",
      opt.modelName,
      opt.maxInputTokens
    );
    map.set(key, {
      key,
      providerName: opt.name || opt.provider || "custom",
      providerDisplay: opt.provider || "custom",
      modelName: opt.modelName,
      displayName: opt.displayName || opt.modelName,
      ...inferred,
    });
  }

  if (currentLlm.modelName) {
    const activeKey = `${currentLlm.name || currentLlm.provider}::${currentLlm.modelName}`;
    if (!map.has(activeKey)) {
      const inferred = inferModelStats(
        currentLlm.provider || "custom",
        currentLlm.modelName
      );
      map.set(activeKey, {
        key: activeKey,
        providerName: currentLlm.name || currentLlm.provider,
        providerDisplay: currentLlm.provider || "custom",
        modelName: currentLlm.modelName,
        displayName: currentLlm.modelName,
        ...inferred,
      });
    }
  }

  return Array.from(map.values());
}

export function formatTokenCount(count: number): string {
  if (count >= 1000) {
    const k = count / 1000;
    return k >= 10 ? `${Math.round(k)}k` : `${k.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(count);
}

export function formatUsd(amount: number): string {
  if (amount <= 0) return "$0.000";
  if (amount < 0.001) return "<$0.001";
  if (amount < 0.1) return `$${amount.toFixed(3)}`;
  return `$${amount.toFixed(2)}`;
}

export function estimateCostForCandidate(
  candidate: ModelCandidate,
  breakdown: ContextBreakdown,
  baselineHighUsd?: number
): CostRange {
  if (candidate.isLocal) {
    return {
      lowUsd: 0,
      highUsd: 0,
      formattedRange: "$0.000 (Local)",
      formattedSingle: "$0.000",
      savePct: 100,
    };
  }

  const uncachedInput = Math.max(
    0,
    breakdown.totalInputTokens - breakdown.cachedTokens
  );
  const cachedCost =
    (breakdown.cachedTokens / 1_000_000) * (candidate.inputCostPer1M * 0.25);
  const inputUsd =
    (uncachedInput / 1_000_000) * candidate.inputCostPer1M + cachedCost;
  const lowOut =
    (breakdown.answerMinTokens / 1_000_000) * candidate.outputCostPer1M;
  const highOut =
    (breakdown.answerMaxTokens / 1_000_000) * candidate.outputCostPer1M;

  const lowUsd = inputUsd + lowOut;
  const highUsd = inputUsd + highOut;

  let savePct = 0;
  if (baselineHighUsd && baselineHighUsd > 0 && highUsd < baselineHighUsd) {
    savePct = Math.max(
      1,
      Math.min(99, Math.round(((baselineHighUsd - highUsd) / baselineHighUsd) * 100))
    );
  }

  const lowStr = formatUsd(lowUsd);
  const highStr = formatUsd(highUsd);
  const formattedRange = lowStr === highStr ? lowStr : `${lowStr} – ${highStr}`;

  return {
    lowUsd,
    highUsd,
    formattedRange,
    formattedSingle: highStr,
    savePct,
  };
}

export interface StrategyRecommendation {
  strategy: "balanced" | "cheapest" | "fastest" | "accurate";
  label: string;
  recommended?: boolean;
  candidate: ModelCandidate;
  cost: CostRange;
}

export function buildStrategyRecommendations(
  candidates: ModelCandidate[],
  breakdown: ContextBreakdown,
  activeCostHighUsd: number
): StrategyRecommendation[] {
  if (candidates.length === 0) return [];

  const maxBaseline = Math.max(
    activeCostHighUsd,
    ...candidates.map((c) => estimateCostForCandidate(c, breakdown).highUsd)
  );

  const byCheapest = [...candidates].sort((a, b) => {
    const ca = estimateCostForCandidate(a, breakdown).highUsd;
    const cb = estimateCostForCandidate(b, breakdown).highUsd;
    return ca - cb || a.latencySec - b.latencySec;
  });

  const byFastest = [...candidates].sort(
    (a, b) => a.latencySec - b.latencySec || a.inputCostPer1M - b.inputCostPer1M
  );

  const byAccurate = [...candidates].sort(
    (a, b) => b.accuracyScore - a.accuracyScore || b.maxInputTokens - a.maxInputTokens
  );

  // Balanced prefers strong accuracy paired with low cost & fast response
  const byBalanced = [...candidates].sort((a, b) => {
    const scoreA =
      a.accuracyScore -
      estimateCostForCandidate(a, breakdown).highUsd * 900 -
      a.latencySec * 1.5;
    const scoreB =
      b.accuracyScore -
      estimateCostForCandidate(b, breakdown).highUsd * 900 -
      b.latencySec * 1.5;
    return scoreB - scoreA;
  });

  const balanced = byBalanced[0]!;
  const cheapest = byCheapest[0]!;
  const fastest = byFastest[0]!;
  const accurate = byAccurate[0]!;

  return [
    {
      strategy: "balanced",
      label: "Balanced",
      recommended: true,
      candidate: balanced,
      cost: estimateCostForCandidate(balanced, breakdown, maxBaseline),
    },
    {
      strategy: "cheapest",
      label: "Cheapest",
      candidate: cheapest,
      cost: estimateCostForCandidate(cheapest, breakdown, maxBaseline),
    },
    {
      strategy: "fastest",
      label: "Fastest",
      candidate: fastest,
      cost: estimateCostForCandidate(fastest, breakdown, maxBaseline),
    },
    {
      strategy: "accurate",
      label: "Most accurate",
      candidate: accurate,
      cost: estimateCostForCandidate(accurate, breakdown, maxBaseline),
    },
  ];
}
