"use client";

import useSWR, { mutate } from "swr";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { SWR_KEYS } from "@/lib/swr-keys";

export type WorkspaceMemberRole = "Admin" | "Collaborator" | "Viewer";

export interface WorkspaceUserSearchResult {
  id: string;
  email: string;
  display_name: string;
  role: string;
}

export interface WorkspaceMemberInput {
  user_id: string;
  role: WorkspaceMemberRole;
}

export interface WorkspaceMemberSnapshot {
  user_id: string;
  email: string;
  display_name: string;
  role: WorkspaceMemberRole;
  added_at: string;
}

export interface WorkspaceProjectSnapshot {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  chat_count: number;
  file_count: number;
}

export interface WorkspaceChatSnapshot {
  id: string;
  name: string;
  creator_name: string;
  creator_email: string | null;
  project_id: number | null;
  project_name: string | null;
  message_count: number;
  time_created: string;
  time_updated: string;
}

export interface WorkspaceBrainNode {
  id: string;
  label: string;
  category: string;
  subtitle?: string | null;
}

export interface WorkspaceBrainEdge {
  source: string;
  target: string;
  relation: string;
}

export interface WorkspaceSummarySnapshot {
  id: string;
  name: string;
  description: string | null;
  my_role: WorkspaceMemberRole;
  member_count: number;
  project_count: number;
  chat_count: number;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceDetailSnapshot extends WorkspaceSummarySnapshot {
  members: WorkspaceMemberSnapshot[];
  projects: WorkspaceProjectSnapshot[];
  chats: WorkspaceChatSnapshot[];
  brain_nodes: WorkspaceBrainNode[];
  brain_edges: WorkspaceBrainEdge[];
}

export function useWorkspaces() {
  const { data, error, isLoading, mutate: mutateList } = useSWR<
    WorkspaceSummarySnapshot[]
  >(SWR_KEYS.workspaces, errorHandlingFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  return {
    workspaces: Array.isArray(data) ? data : [],
    isLoading,
    error,
    refreshWorkspaces: mutateList,
  };
}

export function useWorkspaceDetail(workspaceId: string | undefined) {
  const key = workspaceId ? SWR_KEYS.workspaceDetail(workspaceId) : null;
  const { data, error, isLoading, mutate: mutateDetail } =
    useSWR<WorkspaceDetailSnapshot>(key, errorHandlingFetcher, {
      revalidateOnFocus: false,
    });

  return {
    workspace: data ?? null,
    isLoading,
    error,
    refreshWorkspace: mutateDetail,
  };
}

async function handleApiResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.detail) detail = String(json.detail);
    } catch {
      // Fallback to HTTP status message
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export async function searchWorkspaceUsers(
  query: string
): Promise<WorkspaceUserSearchResult[]> {
  const params = new URLSearchParams({ q: query });
  const res = await fetch(`/api/workspaces/users/search?${params.toString()}`);
  return handleApiResponse<WorkspaceUserSearchResult[]>(res);
}

export async function createWorkspace(payload: {
  name: string;
  description?: string | null;
  members?: WorkspaceMemberInput[];
}): Promise<WorkspaceDetailSnapshot> {
  const res = await fetch("/api/workspaces", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const created = await handleApiResponse<WorkspaceDetailSnapshot>(res);
  await mutate(SWR_KEYS.workspaces);
  return created;
}

export async function updateWorkspace(
  workspaceId: string,
  payload: { name?: string; description?: string | null }
): Promise<WorkspaceDetailSnapshot> {
  const res = await fetch(`/api/workspaces/${workspaceId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const updated = await handleApiResponse<WorkspaceDetailSnapshot>(res);
  await Promise.all([
    mutate(SWR_KEYS.workspaces),
    mutate(SWR_KEYS.workspaceDetail(workspaceId), updated, false),
  ]);
  return updated;
}

export async function deleteWorkspace(workspaceId: string): Promise<void> {
  const res = await fetch(`/api/workspaces/${workspaceId}`, {
    method: "DELETE",
  });
  await handleApiResponse<{ status: string }>(res);
  await mutate(SWR_KEYS.workspaces);
}

export async function upsertWorkspaceMember(
  workspaceId: string,
  payload: WorkspaceMemberInput
): Promise<WorkspaceDetailSnapshot> {
  const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const updated = await handleApiResponse<WorkspaceDetailSnapshot>(res);
  await Promise.all([
    mutate(SWR_KEYS.workspaces),
    mutate(SWR_KEYS.workspaceDetail(workspaceId), updated, false),
  ]);
  return updated;
}

export async function removeWorkspaceMember(
  workspaceId: string,
  memberUserId: string
): Promise<WorkspaceDetailSnapshot> {
  const res = await fetch(
    `/api/workspaces/${workspaceId}/members/${memberUserId}`,
    { method: "DELETE" }
  );
  const updated = await handleApiResponse<WorkspaceDetailSnapshot>(res);
  await Promise.all([
    mutate(SWR_KEYS.workspaces),
    mutate(SWR_KEYS.workspaceDetail(workspaceId), updated, false),
  ]);
  return updated;
}

export async function createWorkspaceProject(
  workspaceId: string,
  payload: { name: string; description?: string | null }
): Promise<WorkspaceDetailSnapshot> {
  const res = await fetch(`/api/workspaces/${workspaceId}/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const updated = await handleApiResponse<WorkspaceDetailSnapshot>(res);
  await Promise.all([
    mutate(SWR_KEYS.workspaces),
    mutate(SWR_KEYS.userProjects),
    mutate(SWR_KEYS.workspaceDetail(workspaceId), updated, false),
  ]);
  return updated;
}

export async function createWorkspaceChat(
  workspaceId: string,
  payload: { name?: string; project_id?: number | null }
): Promise<WorkspaceChatSnapshot> {
  const res = await fetch(`/api/workspaces/${workspaceId}/chats`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const chat = await handleApiResponse<WorkspaceChatSnapshot>(res);
  await Promise.all([
    mutate(SWR_KEYS.workspaces),
    mutate(SWR_KEYS.workspaceDetail(workspaceId)),
    mutate(SWR_KEYS.chatSessions),
  ]);
  return chat;
}

export async function deleteWorkspaceChat(
  workspaceId: string,
  chatSessionId: string
): Promise<WorkspaceDetailSnapshot> {
  const res = await fetch(
    `/api/workspaces/${workspaceId}/chats/${chatSessionId}`,
    { method: "DELETE" }
  );
  const updated = await handleApiResponse<WorkspaceDetailSnapshot>(res);
  await Promise.all([
    mutate(SWR_KEYS.workspaces),
    mutate(SWR_KEYS.workspaceDetail(workspaceId), updated, false),
    mutate(SWR_KEYS.chatSessions),
  ]);
  return updated;
}
