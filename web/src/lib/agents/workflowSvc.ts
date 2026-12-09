import {
  AgentWorkflowSnapshot,
  AgentWorkflowSummaryItem,
  AgentWorkflowUpsertPayload,
  CatalogResponse,
  SchedulePreviewPayload,
  SchedulePreviewResponse,
  WorkflowRunSnapshot,
} from "@/lib/agents/workflowTypes";

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return data.detail;
  } catch {
    // ignore parse failure
  }
  return fallback;
}

export async function fetchAgentCatalog(): Promise<CatalogResponse> {
  const res = await fetch("/api/agent-workflows/catalog", {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to load agent catalog"));
  }
  return res.json();
}

export async function fetchWorkflowsSummary(): Promise<
  Record<number, AgentWorkflowSummaryItem>
> {
  const res = await fetch("/api/agent-workflows/summary", {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to load workflow summary"));
  }
  return res.json();
}

export async function fetchPersonaWorkflow(
  personaId: number
): Promise<AgentWorkflowSnapshot> {
  const res = await fetch(`/api/agent-workflows/persona/${personaId}`, {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to load agent workflow"));
  }
  return res.json();
}

export async function savePersonaWorkflow(
  personaId: number,
  payload: AgentWorkflowUpsertPayload
): Promise<AgentWorkflowSnapshot> {
  const res = await fetch(`/api/agent-workflows/persona/${personaId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to save agent workflow"));
  }
  return res.json();
}

export async function previewWorkflowSchedule(
  payload: SchedulePreviewPayload
): Promise<SchedulePreviewResponse> {
  const res = await fetch("/api/agent-workflows/preview-schedule", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Invalid schedule configuration"));
  }
  return res.json();
}

export async function triggerWorkflowRun(
  personaId: number,
  promptOverride?: string
): Promise<WorkflowRunSnapshot> {
  const res = await fetch(`/api/agent-workflows/persona/${personaId}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(
      promptOverride ? { prompt_override: promptOverride } : {}
    ),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to start workflow run"));
  }
  return res.json();
}

export async function listWorkflowRuns(
  personaId: number
): Promise<WorkflowRunSnapshot[]> {
  const res = await fetch(`/api/agent-workflows/persona/${personaId}/runs`, {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to load workflow runs"));
  }
  return res.json();
}

export async function reviewWorkflowRun(
  runId: string,
  decision: "accept" | "revise" | "reject",
  instructions?: string
): Promise<WorkflowRunSnapshot> {
  const res = await fetch(`/api/agent-workflows/runs/${runId}/review`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      decision,
      instructions: instructions || null,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Failed to submit review decision"));
  }
  return res.json();
}
