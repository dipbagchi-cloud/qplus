import { apiFetch } from "@/api/client";
import type { LLMProviderResponse } from "@/api/types";

export function fetchLlmProviders(
  signal?: AbortSignal,
): Promise<LLMProviderResponse> {
  return apiFetch<LLMProviderResponse>("/api/llm/provider", { signal });
}
