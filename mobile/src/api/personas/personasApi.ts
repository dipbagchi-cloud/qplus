import { apiFetch } from "@/api/client";
import type { MinimalPersonaSnapshot } from "@/api/types";

export function fetchPersonas(
  signal?: AbortSignal,
): Promise<MinimalPersonaSnapshot[]> {
  return apiFetch<MinimalPersonaSnapshot[]>("/api/persona", { signal });
}
