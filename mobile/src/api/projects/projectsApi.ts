import { apiFetch } from "@/api/client";
import type { UserProjectSnapshot } from "@/api/types";

export function fetchProjects(
  signal?: AbortSignal,
): Promise<UserProjectSnapshot[]> {
  return apiFetch<UserProjectSnapshot[]>("/api/user/projects", { signal });
}

export function createProject(name: string): Promise<UserProjectSnapshot> {
  return apiFetch<UserProjectSnapshot>(
    `/api/user/projects/create?name=${encodeURIComponent(name.trim())}`,
    { method: "POST" },
  );
}
