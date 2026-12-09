"use client";

import useSWR from "swr";
import { errorHandlingFetcher } from "@/lib/fetcher";
import {
  AgentWorkflowSnapshot,
  AgentWorkflowSummaryItem,
  CatalogResponse,
} from "@/lib/agents/workflowTypes";

export function useAgentCatalog() {
  const { data, error, isLoading } = useSWR<CatalogResponse>(
    "/api/agent-workflows/catalog",
    errorHandlingFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000,
    }
  );
  return { catalog: data, error, isLoading };
}

export function useWorkflowsSummary() {
  const { data, error, isLoading, mutate } = useSWR<
    Record<number, AgentWorkflowSummaryItem>
  >("/api/agent-workflows/summary", errorHandlingFetcher, {
    revalidateOnFocus: true,
    refreshInterval: 15000,
  });
  return { summaryMap: data ?? {}, error, isLoading, refresh: mutate };
}

export function usePersonaWorkflow(personaId: number | null) {
  const { data, error, isLoading, mutate } = useSWR<AgentWorkflowSnapshot>(
    personaId != null ? `/api/agent-workflows/persona/${personaId}` : null,
    errorHandlingFetcher,
    {
      revalidateOnFocus: false,
      refreshInterval: 6000,
    }
  );
  return { workflow: data, error, isLoading, refresh: mutate };
}
