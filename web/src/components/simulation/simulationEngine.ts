export type SimulationHorizon = 30 | 90 | 365;
export type SimulationSpeed = 1 | 2 | 4;
export type BaseModelTier = "frontier" | "balanced" | "efficient" | "local";
export type DataFeedMode = "live_only" | "hybrid";

export interface SimSourceNode {
  id: string;
  label: string;
  kind: "connector" | "mcp" | "library";
  sourceType: string;
  docsCount: number;
  status: "active" | "syncing" | "paused" | "error" | "sandbox";
  isReal: boolean;
  enabled: boolean;
  boost: number; // 1 = normal, 2 = burst
  ccPairId?: number;
}

export interface SimLevers {
  gain: number; // 0..10 (connector ingest & refresh velocity)
  noiseGate: number; // 0..10 (chunk filtering & dedup threshold)
  humanReview: number; // 0..10 (HITL verification rate)
  autonomy: number; // 0..10 (agentic tool execution confidence)
}

export interface SimConfig {
  horizonDays: SimulationHorizon;
  speed: SimulationSpeed;
  modelTier: BaseModelTier;
  smartRouting: boolean;
  feedbackLoop: boolean;
  autoSync: boolean;
  budgetUsd: number;
  feedMode: DataFeedMode;
  levers: SimLevers;
}

export interface SimReviewItem {
  id: string;
  department: string;
  sourceLabel: string;
  question: string;
  proposedAction: string;
  confidence: number;
  impactQuality: number;
  createdAtDay: number;
}

export interface SimLogEntry {
  id: string;
  day: number;
  category: "SYNC" | "GATE" | "EKG" | "USER" | "REVIEW" | "ROUTE";
  message: string;
  tone: "blue" | "emerald" | "pink" | "amber" | "violet";
}

export interface SimPoint {
  day: number;
  entities: number;
  relations: number;
  quality: number;
  snrDb: number;
  autonomyPct: number;
  reviewPerWeek: number;
  spendUsd: number;
  valueUsd: number;
}

export interface SimDepartmentState {
  id: string;
  label: string;
  entities: number;
  relations: number;
  progress: number; // 0..100
  unlockedTypes: string[];
}

export interface SimSnapshot {
  day: number;
  running: boolean;
  entities: number;
  relations: number;
  chunksIndexed: number;
  chunksDropped: number;
  qualityPct: number;
  baselineQualityPct: number;
  snrDb: number;
  noisePassPct: number;
  autonomyPct: number;
  activeAgentsCount: number;
  reviewQueuePerWeek: number;
  hoursSaved: number;
  valueUsd: number;
  spendUsd: number;
  roiMultiple: number;
  feedbackMultiplier: number;
  departments: SimDepartmentState[];
  history: SimPoint[];
  baselineHistory: SimPoint[];
  pendingReviews: SimReviewItem[];
  logs: SimLogEntry[];
  unlockedOntologies: string[];
}

export interface SimPreset {
  id: string;
  label: string;
  configPatch: Partial<SimConfig> & { levers?: Partial<SimLevers> };
}

export const SIMULATION_PRESETS: SimPreset[] = [
  {
    id: "live_baseline",
    label: "Balanced Live",
    configPatch: {
      modelTier: "balanced",
      smartRouting: true,
      feedbackLoop: true,
      autoSync: true,
      budgetUsd: 1200,
      levers: { gain: 6.5, noiseGate: 5.5, humanReview: 5.5, autonomy: 6.0 },
    },
  },
  {
    id: "high_throughput",
    label: "Max Ingest",
    configPatch: {
      modelTier: "frontier",
      smartRouting: true,
      feedbackLoop: true,
      autoSync: true,
      budgetUsd: 4800,
      levers: { gain: 9.5, noiseGate: 6.5, humanReview: 6.0, autonomy: 8.5 },
    },
  },
  {
    id: "strict_gate",
    label: "Strict Governance",
    configPatch: {
      modelTier: "balanced",
      smartRouting: true,
      feedbackLoop: true,
      autoSync: true,
      budgetUsd: 1500,
      levers: { gain: 5.0, noiseGate: 9.0, humanReview: 8.5, autonomy: 4.5 },
    },
  },
  {
    id: "raw_flood",
    label: "No Gate (Raw)",
    configPatch: {
      modelTier: "frontier",
      smartRouting: false,
      feedbackLoop: false,
      autoSync: true,
      budgetUsd: 3500,
      levers: { gain: 9.5, noiseGate: 1.0, humanReview: 1.5, autonomy: 8.0 },
    },
  },
  {
    id: "local_lean",
    label: "Lean Local LLM",
    configPatch: {
      modelTier: "local",
      smartRouting: true,
      feedbackLoop: true,
      autoSync: true,
      budgetUsd: 350,
      levers: { gain: 5.5, noiseGate: 7.0, humanReview: 6.0, autonomy: 5.5 },
    },
  },
];

export const SANDBOX_CONNECTORS: Omit<SimSourceNode, "id">[] = [
  {
    label: "Microsoft 365",
    kind: "connector",
    sourceType: "sharepoint",
    docsCount: 4280,
    status: "sandbox",
    isReal: false,
    enabled: true,
    boost: 1,
  },
  {
    label: "Google Workspace",
    kind: "connector",
    sourceType: "google_drive",
    docsCount: 3140,
    status: "sandbox",
    isReal: false,
    enabled: true,
    boost: 1,
  },
  {
    label: "Slack",
    kind: "connector",
    sourceType: "slack",
    docsCount: 8920,
    status: "sandbox",
    isReal: false,
    enabled: true,
    boost: 1,
  },
  {
    label: "GitHub",
    kind: "connector",
    sourceType: "github",
    docsCount: 2650,
    status: "sandbox",
    isReal: false,
    enabled: true,
    boost: 1,
  },
  {
    label: "Jira & Confluence",
    kind: "connector",
    sourceType: "jira",
    docsCount: 1840,
    status: "sandbox",
    isReal: false,
    enabled: false,
    boost: 1,
  },
  {
    label: "SAP / ERP MCP",
    kind: "mcp",
    sourceType: "mcp",
    docsCount: 950,
    status: "sandbox",
    isReal: false,
    enabled: true,
    boost: 1,
  },
  {
    label: "CRM / Salesforce",
    kind: "connector",
    sourceType: "salesforce",
    docsCount: 1520,
    status: "sandbox",
    isReal: false,
    enabled: false,
    boost: 1,
  },
];

const MODEL_TIER_FACTOR: Record<
  BaseModelTier,
  { qualityBase: number; costPerUnit: number; label: string }
> = {
  frontier: { qualityBase: 71, costPerUnit: 2.35, label: "Frontier Tier" },
  balanced: { qualityBase: 64, costPerUnit: 1.0, label: "Balanced Router" },
  efficient: { qualityBase: 58, costPerUnit: 0.45, label: "Efficient Fast" },
  local: { qualityBase: 54, costPerUnit: 0.14, label: "Local / Ollama" },
};

const ONTOLOGY_POOL = [
  "Person",
  "Document",
  "Project",
  "System",
  "Customer",
  "Invoice",
  "Policy",
  "Repository",
  "Incident",
  "Contract",
  "Workflow",
  "KPI_Metric",
  "Approval",
  "Sprint",
  "Vendor",
  "Asset",
];

const BASE_DEPARTMENTS: Omit<SimDepartmentState, "entities" | "relations" | "progress" | "unlockedTypes">[] =
  [
    { id: "finance", label: "Finance" },
    { id: "ops", label: "Operations" },
    { id: "eng", label: "Engineering" },
    { id: "sales", label: "Sales" },
    { id: "hr", label: "People & HR" },
  ];

const SAMPLE_REVIEW_POOL: Array<{
  department: string;
  question: string;
  proposedAction: string;
}> = [
  {
    department: "Finance",
    question: "Resolve Q4 vendor rebate discrepancy across ERP + Drive invoice?",
    proposedAction: "Link Vendor:AcmeCorp -> INV-8842 (confidence 78%)",
  },
  {
    department: "Engineering",
    question: "Promote runbook patch v2.4 as canonical recovery SOP?",
    proposedAction: "Deprecate stale v1.9 chunk in Confluence vector index",
  },
  {
    department: "Operations",
    question: "Approve autonomous SLA escalation route to Slack #ops-alerts?",
    proposedAction: "Enable P1 ticket auto-triage MCP write action",
  },
  {
    department: "Sales",
    question: "Merge duplicate enterprise account alias into primary CRM entity?",
    proposedAction: "Alias Acme Global Ltd -> Acme Corp in EKG",
  },
  {
    department: "People & HR",
    question: "Apply regional policy ACL restriction to EMEA onboarding deck?",
    proposedAction: "Scope access group to eu-hr-curators only",
  },
];

export function createInitialSnapshot(
  realDocsCount: number,
  realAgentCount: number,
  realKgEntities: number,
  baselineHistory: SimPoint[] = []
): SimSnapshot {
  const startEntities = Math.max(realKgEntities, Math.round(realDocsCount * 0.35));
  const startRelations = Math.round(startEntities * 1.9);
  const startPoint: SimPoint = {
    day: 0,
    entities: startEntities,
    relations: startRelations,
    quality: 58,
    snrDb: 2.2,
    autonomyPct: Math.min(28, realAgentCount * 4),
    reviewPerWeek: 6,
    spendUsd: 0,
    valueUsd: 0,
  };

  return {
    day: 0,
    running: true,
    entities: startEntities,
    relations: startRelations,
    chunksIndexed: realDocsCount,
    chunksDropped: 0,
    qualityPct: 58,
    baselineQualityPct: 58,
    snrDb: 2.2,
    noisePassPct: 72,
    autonomyPct: Math.min(28, realAgentCount * 4),
    activeAgentsCount: Math.max(1, realAgentCount),
    reviewQueuePerWeek: 6,
    hoursSaved: 0,
    valueUsd: 0,
    spendUsd: 0,
    roiMultiple: 1.0,
    feedbackMultiplier: 1.0,
    departments: BASE_DEPARTMENTS.map((d) => ({
      ...d,
      entities: Math.round(startEntities / 5),
      relations: Math.round(startRelations / 5),
      progress: 14,
      unlockedTypes: ["Person", "Document"],
    })),
    history: [startPoint],
    baselineHistory,
    pendingReviews: [
      {
        id: "rev-init-1",
        department: SAMPLE_REVIEW_POOL[0]!.department,
        sourceLabel: "Live Index",
        question: SAMPLE_REVIEW_POOL[0]!.question,
        proposedAction: SAMPLE_REVIEW_POOL[0]!.proposedAction,
        confidence: 78,
        impactQuality: 1.8,
        createdAtDay: 0,
      },
    ],
    logs: [
      {
        id: "log-init",
        day: 0,
        category: "SYNC",
        message: `Synced ${realDocsCount.toLocaleString()} live docs & ${Math.max(1, realAgentCount)} active agents`,
        tone: "blue",
      },
    ],
    unlockedOntologies: ["Person", "Document", "Project", "System"],
  };
}

export function stepSimulation(
  prev: SimSnapshot,
  sources: SimSourceNode[],
  config: SimConfig,
  realAgentCount: number,
  tickDeltaDays: number
): SimSnapshot {
  const nextDay = Math.min(config.horizonDays, prev.day + tickDeltaDays);
  const finished = nextDay >= config.horizonDays;

  const activeSources = sources.filter((s) => s.enabled);
  const sourceWeight = activeSources.reduce(
    (sum, s) => sum + (s.isReal ? 1.35 : 0.95) * s.boost,
    0
  );

  const gainNorm = config.levers.gain / 10; // 0..1
  const gateNorm = config.levers.noiseGate / 10;
  const reviewNorm = config.levers.humanReview / 10;
  const autonomyNorm = config.levers.autonomy / 10;

  const tier = MODEL_TIER_FACTOR[config.modelTier];
  const routingFactor = config.smartRouting ? 0.68 : 1.0;

  // Noise filtering: higher gate filters low-signal noise but very high gate (>0.9) slightly clips tail docs
  const noisePassPct = Math.max(
    18,
    Math.min(98, Math.round(98 - gateNorm * 64 + gainNorm * 8))
  );
  const snrDb = Number(
    (
      -1.2 +
      gateNorm * 7.8 +
      reviewNorm * 2.1 -
      Math.max(0, gainNorm - gateNorm) * 2.4
    ).toFixed(1)
  );

  // Chunks & entity throughput scaled by budget headroom
  const monthlyBurnRate =
    (sourceWeight * (0.4 + gainNorm * 1.1) * 48 +
      autonomyNorm * realAgentCount * 14) *
    tier.costPerUnit *
    routingFactor;

  const budgetHeadroom = Math.min(
    1.25,
    Math.max(0.25, config.budgetUsd / Math.max(120, monthlyBurnRate))
  );

  const syncFactor = config.autoSync ? 1.0 : 0.45;
  const newCleanChunks = Math.max(
    0,
    Math.round(
      sourceWeight *
        (4 + gainNorm * 22) *
        (noisePassPct / 100) *
        syncFactor *
        budgetHeadroom *
        tickDeltaDays
    )
  );
  const newDroppedChunks = Math.max(
    0,
    Math.round(newCleanChunks * ((100 - noisePassPct) / Math.max(15, noisePassPct)))
  );

  const feedbackBoost = config.feedbackLoop
    ? 1 + Math.min(0.45, reviewNorm * 0.28 + prev.day / 900)
    : 1.0;

  const newEntities = Math.max(
    0,
    Math.round(newCleanChunks * 0.28 * (0.75 + gateNorm * 0.5))
  );
  const newRelations = Math.max(
    0,
    Math.round(newEntities * (2.05 + reviewNorm * 0.6))
  );

  const totalEntities = prev.entities + newEntities;
  const totalRelations = prev.relations + newRelations;

  // Answer quality rises with clean EKG density + gate + human review feedback - un-gated noise
  const targetQuality = Math.min(
    98.5,
    tier.qualityBase +
      Math.min(18, Math.log10(Math.max(10, totalEntities)) * 4.8) +
      Math.max(0, snrDb) * 1.65 +
      (config.feedbackLoop ? reviewNorm * 8.5 : 0) -
      (gateNorm < 0.25 ? (0.25 - gateNorm) * 26 : 0)
  );
  const qualityPct = Number(
    (prev.qualityPct + (targetQuality - prev.qualityPct) * 0.24).toFixed(1)
  );

  // Autonomy increases as quality & EKG maturity cross trust thresholds
  const targetAutonomy = Math.min(
    89,
    Math.max(
      4,
      (qualityPct - 48) * 1.15 * (0.45 + autonomyNorm * 0.8) * (feedbackBoost * 0.92)
    )
  );
  const autonomyPct = Number(
    (prev.autonomyPct + (targetAutonomy - prev.autonomyPct) * 0.22).toFixed(1)
  );

  const spendDelta = Number(((monthlyBurnRate / 30) * tickDeltaDays).toFixed(2));
  const spendUsd = Number((prev.spendUsd + spendDelta).toFixed(0));

  const hoursDelta = Number(
    (
      ((autonomyPct / 100) * (sourceWeight * 1.3 + realAgentCount * 0.9) * tickDeltaDays) /
      2.2
    ).toFixed(2)
  );
  const hoursSaved = Number((prev.hoursSaved + hoursDelta).toFixed(1));
  const valueUsd = Math.round(hoursSaved * 74);
  const roiMultiple =
    spendUsd > 0 ? Number(Math.max(0.4, valueUsd / spendUsd).toFixed(1)) : 1.0;

  const reviewQueuePerWeek = Math.max(
    1,
    Math.round(
      (autonomyNorm * 28 + sourceWeight * 2.5) *
        (0.35 + reviewNorm * 0.85) *
        (1 - Math.min(0.65, qualityPct / 145))
    )
  );

  // Departments update cleanly
  const departments = prev.departments.map((dept, idx) => {
    const share = [0.22, 0.24, 0.26, 0.16, 0.12][idx] ?? 0.2;
    const deptEntities = Math.round(totalEntities * share);
    const deptRel = Math.round(totalRelations * share);
    const progress = Math.min(
      98,
      Math.round(18 + autonomyPct * 0.72 + (idx % 2 === 0 ? 6 : 2))
    );
    const unlockedCount = Math.min(
      ONTOLOGY_POOL.length,
      2 + Math.floor((totalEntities + idx * 40) / 140)
    );
    return {
      ...dept,
      entities: deptEntities,
      relations: deptRel,
      progress,
      unlockedTypes: ONTOLOGY_POOL.slice(0, unlockedCount),
    };
  });

  const unlockedOntologies = ONTOLOGY_POOL.slice(
    0,
    Math.min(ONTOLOGY_POOL.length, 4 + Math.floor(totalEntities / 95))
  );

  // Record chart point every >= 2 days (max 50 points for lightweight SVG)
  const lastPt = prev.history[prev.history.length - 1];
  const shouldAppendPoint =
    !lastPt || nextDay - lastPt.day >= Math.max(1, config.horizonDays / 40) || finished;
  const history = shouldAppendPoint
    ? [
        ...prev.history.slice(-47),
        {
          day: Math.round(nextDay),
          entities: totalEntities,
          relations: totalRelations,
          quality: qualityPct,
          snrDb,
          autonomyPct,
          reviewPerWeek: reviewQueuePerWeek,
          spendUsd,
          valueUsd,
        },
      ]
    : prev.history;

  // Periodic review queue & event ticker updates
  let pendingReviews = prev.pendingReviews;
  let logs = prev.logs;

  const prevWholeDay = Math.floor(prev.day);
  const nextWholeDay = Math.floor(nextDay);
  if (nextWholeDay > prevWholeDay) {
    if (nextWholeDay % 5 === 0 && pendingReviews.length < 4 && activeSources.length > 0) {
      const sample =
        SAMPLE_REVIEW_POOL[(nextWholeDay + activeSources.length) % SAMPLE_REVIEW_POOL.length]!;
      const src = activeSources[nextWholeDay % activeSources.length]!;
      pendingReviews = [
        ...pendingReviews,
        {
          id: `rev-${nextWholeDay}-${pendingReviews.length}`,
          department: sample.department,
          sourceLabel: src.label,
          question: sample.question,
          proposedAction: sample.proposedAction,
          confidence: Math.min(93, Math.round(64 + qualityPct * 0.28)),
          impactQuality: 1.4,
          createdAtDay: nextWholeDay,
        },
      ];
    }

    if (nextWholeDay % 3 === 0 || nextWholeDay <= 2) {
      const src = activeSources[nextWholeDay % Math.max(1, activeSources.length)];
      const events: SimLogEntry[] = [
        {
          id: `log-sync-${nextWholeDay}`,
          day: nextWholeDay,
          category: "SYNC",
          message: `${src?.label ?? "Workspace"} ingested +${newCleanChunks} chunks (${newDroppedChunks} noise filtered)`,
          tone: "blue",
        },
        {
          id: `log-ekg-${nextWholeDay}`,
          day: nextWholeDay,
          category: "EKG",
          message: `EKG merged +${newEntities} entities · SNR ${snrDb >= 0 ? "+" : ""}${snrDb} dB`,
          tone: "violet",
        },
        {
          id: `log-user-${nextWholeDay}`,
          day: nextWholeDay,
          category: "USER",
          message: `${Math.round(autonomyPct)}% user queries auto-resolved via ${tier.label}`,
          tone: "emerald",
        },
      ];
      const chosen = events[nextWholeDay % events.length]!;
      logs = [chosen, ...prev.logs].slice(0, 14);
    }
  }

  return {
    day: nextDay,
    running: finished ? false : prev.running,
    entities: totalEntities,
    relations: totalRelations,
    chunksIndexed: prev.chunksIndexed + newCleanChunks,
    chunksDropped: prev.chunksDropped + newDroppedChunks,
    qualityPct,
    baselineQualityPct: prev.baselineQualityPct,
    snrDb,
    noisePassPct,
    autonomyPct,
    activeAgentsCount: Math.max(1, realAgentCount + (autonomyPct > 45 ? 2 : 0)),
    reviewQueuePerWeek,
    hoursSaved,
    valueUsd,
    spendUsd,
    roiMultiple,
    feedbackMultiplier: Number(feedbackBoost.toFixed(2)),
    departments,
    history,
    baselineHistory: prev.baselineHistory,
    pendingReviews,
    logs,
    unlockedOntologies,
  };
}
