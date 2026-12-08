"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import {
  Bell,
  Brain,
  Check,
  FolderKanban,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Modal from "@/refresh-components/Modal";
import {
  createWorkspaceChat,
  createWorkspaceProject,
  deleteWorkspace,
  deleteWorkspaceChat,
  removeWorkspaceMember,
  searchWorkspaceUsers,
  updateWorkspace,
  upsertWorkspaceMember,
  useWorkspaceDetail,
  WorkspaceBrainNode,
  WorkspaceDetailSnapshot,
  WorkspaceMemberRole,
  WorkspaceUserSearchResult,
} from "@/lib/workspaces/svc";
import { toast } from "@/hooks/useToast";
import { cn } from "@opal/utils";

const DEFAULT_CATEGORY_STYLE = {
  fill: "#2563EB",
  stroke: "#1D4ED8",
  badge: "bg-[#2563EB]/12 text-[#2563EB]",
  label: "Chats",
};

const CATEGORY_COLORS: Record<
  string,
  { fill: string; stroke: string; badge: string; label: string }
> = {
  workspace: {
    fill: "#343CED",
    stroke: "#232AB8",
    badge: "bg-[#343CED]/12 text-[#343CED]",
    label: "Workspace",
  },
  member: {
    fill: "#0B875B",
    stroke: "#076342",
    badge: "bg-[#0B875B]/12 text-[#0B875B]",
    label: "Members",
  },
  project: {
    fill: "#6D28D9",
    stroke: "#5B21B6",
    badge: "bg-[#6D28D9]/12 text-[#6D28D9]",
    label: "Projects",
  },
  chat: DEFAULT_CATEGORY_STYLE,
};

function formatWorkspaceTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    month: "numeric",
    day: "numeric",
    year: "2-digit",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/**
 * Interactive Workspace Knowledge Brain modal visualising workspace entities
 * (members, projects, shared chats) and their relational graph.
 */
function WorkspaceBrainModal({
  open,
  onOpenChange,
  workspace,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: WorkspaceDetailSnapshot;
}) {
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [selectedNode, setSelectedNode] = useState<WorkspaceBrainNode | null>(
    null
  );

  const visibleNodes = useMemo(() => {
    if (filterCategory === "all") return workspace.brain_nodes;
    return workspace.brain_nodes.filter(
      (node) => node.category === "workspace" || node.category === filterCategory
    );
  }, [workspace.brain_nodes, filterCategory]);

  const positions = useMemo(() => {
    const center = { x: 320, y: 190 };
    const map = new Map<string, { x: number; y: number }>();
    const root = visibleNodes.find((n) => n.category === "workspace");
    if (root) map.set(root.id, center);

    const satellites = visibleNodes.filter((n) => n.category !== "workspace");
    const count = Math.max(satellites.length, 1);
    satellites.forEach((node, idx) => {
      const angle = (2 * Math.PI * idx) / count - Math.PI / 2;
      const radiusX = count > 8 ? 220 : 180;
      const radiusY = count > 8 ? 135 : 120;
      map.set(node.id, {
        x: Math.round(center.x + radiusX * Math.cos(angle)),
        y: Math.round(center.y + radiusY * Math.sin(angle)),
      });
    });
    return map;
  }, [visibleNodes]);

  const activeNode =
    selectedNode && visibleNodes.some((n) => n.id === selectedNode.id)
      ? selectedNode
      : visibleNodes[0] ?? null;

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <Modal.Content width="lg" height="lg">
        <Modal.Header
          title={`${workspace.name} — Workspace Brain`}
          description="Shared knowledge graph connecting members, project folders, and collaborative threads."
          onClose={() => onOpenChange(false)}
        />
        <Modal.Body>
          <div className="space-y-4 w-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "all", label: `All (${workspace.brain_nodes.length})` },
                {
                  key: "member",
                  label: `Members (${workspace.members.length})`,
                },
                {
                  key: "project",
                  label: `Projects (${workspace.projects.length})`,
                },
                { key: "chat", label: `Chats (${workspace.chats.length})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterCategory(tab.key)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[12px] font-medium transition-colors border",
                    filterCategory === tab.key
                      ? "bg-[#343CED] text-white border-[#343CED]"
                      : "bg-background-tint-01 text-text-04 border-border-01 hover:bg-background-tint-02"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[12px] text-text-03">
              {workspace.brain_nodes.length} entities ·{" "}
              {workspace.brain_edges.length} links
            </span>
          </div>

          <div className="rounded-16 border border-border-01 bg-gradient-to-br from-[#F9FAFD] via-white to-[#F2F4FF] dark:from-[#12141E] dark:via-[#151824] dark:to-[#181D30] p-3">
            <svg viewBox="0 0 640 380" className="w-full h-[300px]">
              {workspace.brain_edges.map((edge, idx) => {
                const from = positions.get(edge.source);
                const to = positions.get(edge.target);
                if (!from || !to) return null;
                return (
                  <g key={`${edge.source}-${edge.target}-${idx}`}>
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke="#CBD5E1"
                      strokeWidth="1.5"
                      strokeDasharray={
                        edge.relation === "in_project" ? "4 3" : undefined
                      }
                    />
                  </g>
                );
              })}

              {visibleNodes.map((node) => {
                const pos = positions.get(node.id);
                if (!pos) return null;
                const style =
                  CATEGORY_COLORS[node.category] ?? DEFAULT_CATEGORY_STYLE;
                const isRoot = node.category === "workspace";
                const isSelected = activeNode?.id === node.id;
                const label =
                  node.label.length > 20
                    ? `${node.label.slice(0, 18)}…`
                    : node.label;

                return (
                  <g
                    key={node.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedNode(node)}
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isRoot ? 26 : 16}
                      fill={style.fill}
                      stroke={isSelected ? "#EC4899" : style.stroke}
                      strokeWidth={isSelected ? 3 : 1.5}
                      opacity={0.94}
                    />
                    <text
                      x={pos.x}
                      y={pos.y + (isRoot ? 42 : 30)}
                      textAnchor="middle"
                      className="fill-current text-[11px] font-medium text-text-05 select-none"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {activeNode && (
            <div className="rounded-12 border border-border-01 bg-background-tint-01 px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      (CATEGORY_COLORS[activeNode.category] ??
                        DEFAULT_CATEGORY_STYLE).badge
                    )}
                  >
                    {(CATEGORY_COLORS[activeNode.category] ??
                      DEFAULT_CATEGORY_STYLE).label}
                  </span>
                  <span className="text-[14px] font-semibold text-text-05">
                    {activeNode.label}
                  </span>
                </div>
                {activeNode.subtitle && (
                  <p className="mt-1 text-[12px] text-text-03">
                    {activeNode.subtitle}
                  </p>
                )}
              </div>
              <Sparkles className="h-4 w-4 shrink-0 text-[#343CED]" />
            </div>
          )}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-12 border border-border-01 px-4 py-2 text-[13px] font-medium text-text-05 hover:bg-background-tint-01"
          >
            Close
          </button>
        </Modal.Footer>
      </Modal.Content>
    </Modal>
  );
}

/**
 * Members management modal: lists active workspace members, lets Admins search
 * users in the directory, assign roles (Admin / Collaborator / Viewer), and
 * remove members cleanly.
 */
function WorkspaceMembersModal({
  open,
  onOpenChange,
  workspace,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: WorkspaceDetailSnapshot;
  onUpdated: () => Promise<void> | void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<WorkspaceUserSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const isAdmin = workspace.my_role === "Admin";

  useEffect(() => {
    if (!open || !isAdmin) {
      setQuery("");
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const users = await searchWorkspaceUsers(query);
        if (!cancelled) setResults(users);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, isAdmin, query]);

  const memberIds = useMemo(
    () => new Set(workspace.members.map((m) => m.user_id)),
    [workspace.members]
  );

  const handleRoleChange = async (
    userId: string,
    role: WorkspaceMemberRole
  ) => {
    setBusyId(userId);
    try {
      await upsertWorkspaceMember(workspace.id, { user_id: userId, role });
      await onUpdated();
      toast.success("Member role updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update member"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (userId: string) => {
    setBusyId(userId);
    try {
      await removeWorkspaceMember(workspace.id, userId);
      await onUpdated();
      toast.success("Member removed");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to remove member"
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <Modal.Content width="md" height="lg">
        <Modal.Header
          title={`Members (${workspace.members.length})`}
          description="People with access to this workspace see all shared projects and chats."
          onClose={() => onOpenChange(false)}
        />
        <Modal.Body>
          <div className="space-y-4 w-full">
          {isAdmin && (
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold uppercase tracking-wide text-text-03">
                Invite or add teammate
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-03" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name or email..."
                  className="w-full rounded-12 border border-border-01 bg-background-tint-01 pl-9 pr-3 py-2 text-[13px] text-text-05 outline-none focus:border-[#343CED]"
                />
              </div>

              {(searching || results.length > 0) && (
                <div className="max-h-40 overflow-y-auto rounded-12 border border-border-01 divide-y divide-border-01">
                  {searching && results.length === 0 && (
                    <div className="px-3 py-2.5 text-[12px] text-text-03">
                      Searching directory...
                    </div>
                  )}
                  {results
                    .filter((u) => !memberIds.has(u.id))
                    .map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-background-tint-01"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-text-05">
                            {user.display_name}
                          </p>
                          <p className="truncate text-[11px] text-text-03">
                            {user.email}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === user.id}
                          onClick={() =>
                            handleRoleChange(user.id, "Collaborator")
                          }
                          className="inline-flex items-center gap-1 rounded-08 bg-[#343CED] px-2.5 py-1 text-[12px] font-medium text-white hover:opacity-95 disabled:opacity-50"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </div>
                    ))}
                  {!searching &&
                    results.filter((u) => !memberIds.has(u.id)).length ===
                      0 && (
                      <div className="px-3 py-2 text-[12px] text-text-03">
                        Matching users are already in this workspace.
                      </div>
                    )}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            {workspace.members.map((member) => (
              <div
                key={member.user_id}
                className="flex items-center justify-between gap-3 rounded-12 border border-border-01 bg-background-tint-01 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-text-05">
                    {member.display_name}
                  </p>
                  <p className="truncate text-[12px] text-text-03">
                    {member.email}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isAdmin ? (
                    <>
                      <select
                        value={member.role}
                        disabled={busyId === member.user_id}
                        onChange={(e) =>
                          handleRoleChange(
                            member.user_id,
                            e.target.value as WorkspaceMemberRole
                          )
                        }
                        className="rounded-08 border border-border-01 bg-white dark:bg-background-tint-02 px-2.5 py-1 text-[12px] font-medium text-text-05 outline-none"
                      >
                        <option value="Admin">Admin</option>
                        <option value="Collaborator">Collaborator</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        aria-label={`Remove ${member.display_name}`}
                        disabled={busyId === member.user_id}
                        onClick={() => handleRemove(member.user_id)}
                        className="rounded-08 p-1.5 text-text-03 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 disabled:opacity-40"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <span className="rounded-08 border border-border-01 bg-white dark:bg-background-tint-02 px-2.5 py-1 text-[12px] font-medium text-text-04">
                      {member.role}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-12 border border-border-01 px-4 py-2 text-[13px] font-medium text-text-05 hover:bg-background-tint-01"
          >
            Done
          </button>
        </Modal.Footer>
      </Modal.Content>
    </Modal>
  );
}

export default function WorkspaceDetailView({
  workspaceId,
}: {
  workspaceId: string;
}) {
  const router = useRouter();
  const { workspace, isLoading, error, refreshWorkspace } =
    useWorkspaceDetail(workspaceId);

  const [brainOpen, setBrainOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);

  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);

  const [projectName, setProjectName] = useState("");
  const [projectDesc, setProjectDesc] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);

  const [creatingChat, setCreatingChat] = useState(false);
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);

  useEffect(() => {
    if (workspace) {
      setEditName(workspace.name);
      setEditDescription(workspace.description ?? "");
    }
  }, [workspace]);

  const handleCreateChat = async (projectId?: number | null) => {
    if (!workspace || creatingChat) return;
    setCreatingChat(true);
    try {
      await createWorkspaceChat(workspace.id, {
        name: "New Chat",
        project_id: projectId ?? null,
      });
      await refreshWorkspace();
      toast.success("Chat created in workspace");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create workspace chat"
      );
    } finally {
      setCreatingChat(false);
    }
  };

  const handleDeleteChat = async (
    e: React.MouseEvent,
    chatSessionId: string
  ) => {
    e.stopPropagation();
    if (!workspace || deletingChatId) return;
    setDeletingChatId(chatSessionId);
    try {
      await deleteWorkspaceChat(workspace.id, chatSessionId);
      await refreshWorkspace();
      toast.success("Chat removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete chat");
    } finally {
      setDeletingChatId(null);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !projectName.trim() || creatingProject) return;
    setCreatingProject(true);
    try {
      await createWorkspaceProject(workspace.id, {
        name: projectName.trim(),
        description: projectDesc.trim() || null,
      });
      setProjectName("");
      setProjectDesc("");
      setNewProjectOpen(false);
      await refreshWorkspace();
      toast.success("Project created");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create project"
      );
    } finally {
      setCreatingProject(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !editName.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      await updateWorkspace(workspace.id, {
        name: editName.trim(),
        description: editDescription.trim() || null,
      });
      setEditOpen(false);
      await refreshWorkspace();
      toast.success("Workspace updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update workspace"
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!workspace || deletingWorkspace) return;
    setDeletingWorkspace(true);
    try {
      await deleteWorkspace(workspace.id);
      toast.success("Workspace deleted");
      router.push("/app");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete workspace"
      );
      setDeletingWorkspace(false);
    }
  };

  if (isLoading && !workspace) {
    return (
      <div className="flex h-full min-h-[60vh] w-full items-center justify-center">
        <div className="inline-flex items-center gap-2 text-[14px] text-text-03">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading workspace...
        </div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12">
        <div className="rounded-16 border border-border-01 bg-background-tint-01 p-6 text-center space-y-3">
          <p className="text-[16px] font-semibold text-text-05">
            Workspace unavailable
          </p>
          <p className="text-[13px] text-text-03">
            This shared workspace could not be found or you do not have access
            to it.
          </p>
          <Link
            href="/app"
            className="inline-flex items-center rounded-12 bg-[#343CED] px-4 py-2 text-[13px] font-medium text-white"
          >
            Back to chats
          </Link>
        </div>
      </div>
    );
  }

  const canModify = workspace.my_role !== "Viewer";
  const isAdmin = workspace.my_role === "Admin";

  return (
    <div className="h-full w-full overflow-y-auto bg-background-neutral-00">
      <div className="mx-auto max-w-5xl px-6 sm:px-10 py-6 space-y-6">
        {/* Top breadcrumb */}
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium text-text-03">
            Workspace
          </span>
          {workspace.description && (
            <span className="hidden sm:inline text-[12px] text-text-03 truncate max-w-md">
              {workspace.description}
            </span>
          )}
        </div>

        {/* Workspace header bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-12 bg-[#ECEFF4] dark:bg-white/10 text-text-04">
              <Users className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[22px] font-bold tracking-tight text-text-05">
                {workspace.name}
              </h1>
              {workspace.description && (
                <p className="truncate text-[13px] text-text-03 sm:hidden">
                  {workspace.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                aria-label="Workspace notifications"
                onClick={() => setActivityOpen((prev) => !prev)}
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-12 border border-border-01 bg-white dark:bg-background-tint-02 text-text-04 hover:bg-background-tint-01 transition-colors",
                  activityOpen && "border-[#343CED] text-[#343CED]"
                )}
              >
                <Bell className="h-4 w-4" />
              </button>
              {activityOpen && (
                <div className="absolute right-0 mt-2 w-72 z-30 rounded-16 border border-border-01 bg-white dark:bg-background-tint-02 p-3.5 shadow-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-text-05">
                      Workspace activity
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivityOpen(false)}
                      className="text-text-03 hover:text-text-05"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-[12px] text-text-03">
                    {workspace.member_count} members ·{" "}
                    {workspace.project_count} projects ·{" "}
                    {workspace.chat_count} shared chats
                  </p>
                  {workspace.chats[0] && (
                    <div className="rounded-12 bg-background-tint-01 p-2.5 text-[12px]">
                      <span className="font-medium text-text-05 block truncate">
                        Latest: {workspace.chats[0].name}
                      </span>
                      <span className="text-text-03">
                        {formatWorkspaceTimestamp(
                          workspace.chats[0].time_updated
                        )}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setBrainOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-12 border border-border-01 bg-white dark:bg-background-tint-02 px-3 py-2 text-[13px] font-medium text-text-05 hover:bg-background-tint-01 transition-colors"
            >
              <Brain className="h-4 w-4 text-text-04" />
              <span>Brain</span>
            </button>

            <button
              type="button"
              onClick={() => setMembersOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-12 border border-border-01 bg-white dark:bg-background-tint-02 px-3 py-2 text-[13px] font-medium text-text-05 hover:bg-background-tint-01 transition-colors"
            >
              <span>
                {workspace.member_count}{" "}
                {workspace.member_count === 1 ? "member" : "members"}
              </span>
            </button>

            {isAdmin && (
              <button
                type="button"
                aria-label="Edit workspace"
                onClick={() => setEditOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-12 border border-border-01 bg-white dark:bg-background-tint-02 text-text-04 hover:bg-background-tint-01 transition-colors"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Projects Section Card */}
        <section className="rounded-16 border border-border-01 bg-[#F8F9FB] dark:bg-background-tint-01/80 p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-[14px] font-semibold text-text-05">
                Projects
              </h2>
              <p className="mt-0.5 text-[13px] text-text-03">
                Folders for chats, agents and workflows. They all share the
                workspace brain.
              </p>
            </div>
            {workspace.projects.length > 0 && canModify && (
              <button
                type="button"
                onClick={() => setNewProjectOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-12 border border-border-01 bg-white dark:bg-background-tint-02 px-3 py-1.5 text-[13px] font-medium text-text-05 hover:bg-background-tint-01 transition-colors shadow-2xs shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                New project
              </button>
            )}
          </div>

          {workspace.projects.length === 0 ? (
            <div className="pt-1 space-y-3">
              <p className="text-[13px] text-text-03">No projects yet.</p>
              {canModify && (
                <button
                  type="button"
                  onClick={() => setNewProjectOpen(true)}
                  className="inline-flex items-center rounded-12 border border-border-01 bg-white dark:bg-background-tint-02 px-3.5 py-2 text-[13px] font-medium text-text-05 hover:bg-background-tint-01 transition-colors shadow-2xs"
                >
                  New project
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              {workspace.projects.map((project) => (
                <div
                  key={project.id}
                  className="group rounded-12 border border-border-01 bg-white dark:bg-background-tint-02 p-3.5 hover:border-[#343CED]/40 transition-colors flex flex-col justify-between gap-2.5"
                >
                  <Link
                    href={`/app/projects/${project.id}` as Route}
                    className="space-y-1"
                  >
                    <div className="flex items-center gap-2">
                      <FolderKanban className="h-4 w-4 text-[#343CED] shrink-0" />
                      <span className="truncate text-[14px] font-semibold text-text-05 group-hover:text-[#343CED] transition-colors">
                        {project.name}
                      </span>
                    </div>
                    {project.description && (
                      <p className="line-clamp-2 text-[12px] text-text-03">
                        {project.description}
                      </p>
                    )}
                  </Link>
                  <div className="flex items-center justify-between text-[11px] text-text-03 pt-1 border-t border-border-01/70">
                    <span>
                      {project.chat_count} chats · {project.file_count} files
                    </span>
                    {canModify && (
                      <button
                        type="button"
                        onClick={() => handleCreateChat(project.id)}
                        className="font-medium text-[#343CED] hover:underline"
                      >
                        + Chat
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* New chat in workspace action row */}
        {canModify && (
          <button
            type="button"
            disabled={creatingChat}
            onClick={() => handleCreateChat(null)}
            className="w-full rounded-16 border border-border-01 bg-[#F8F9FB] dark:bg-background-tint-01/80 px-5 py-4 flex items-center justify-between gap-4 text-left hover:border-[#343CED]/40 hover:bg-white dark:hover:bg-background-tint-02 transition-all disabled:opacity-60"
          >
            <span className="inline-flex items-center gap-2.5 text-[14px] font-medium text-text-04">
              {creatingChat ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#343CED]" />
              ) : (
                <Plus className="h-4 w-4 text-text-03" />
              )}
              <span>New chat in {workspace.name}</span>
            </span>
            <span className="text-[13px] text-text-03 shrink-0">
              Visible to all {workspace.member_count}{" "}
              {workspace.member_count === 1 ? "member" : "members"}
            </span>
          </button>
        )}

        {/* Chats list */}
        <section className="space-y-3 pb-10">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-semibold text-text-05">Chats</h2>
            <span className="text-[14px] font-normal text-text-03">
              {workspace.chats.length}
            </span>
          </div>

          {workspace.chats.length === 0 ? (
            <div className="rounded-16 border border-dashed border-border-01 px-5 py-6 text-center text-[13px] text-text-03">
              No chats in this workspace yet. Start one above to share it with
              every member.
            </div>
          ) : (
            <div className="space-y-2.5">
              {workspace.chats.map((chat) => {
                const msgLabel =
                  chat.message_count === 0
                    ? "No messages yet"
                    : chat.message_count === 1
                    ? "1 message"
                    : `${chat.message_count} messages`;
                return (
                  <div
                    key={chat.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => router.push(`/app?chatId=${chat.id}` as Route)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(`/app?chatId=${chat.id}` as Route);
                      }
                    }}
                    className="group cursor-pointer rounded-16 border border-border-01 bg-[#F8F9FB] dark:bg-background-tint-01/80 px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white dark:hover:bg-background-tint-02 hover:border-[#343CED]/35 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#2563EB]" />
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-text-05 group-hover:text-[#343CED] transition-colors">
                          {chat.name}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-text-03">
                          {chat.creator_name} ·{" "}
                          {chat.project_name ?? "No project"} · {msgLabel} ·{" "}
                          {formatWorkspaceTimestamp(chat.time_updated)}
                        </p>
                      </div>
                    </div>

                    {canModify && (
                      <button
                        type="button"
                        aria-label={`Delete chat ${chat.name}`}
                        disabled={deletingChatId === chat.id}
                        onClick={(e) => handleDeleteChat(e, chat.id)}
                        className="shrink-0 rounded-08 p-1.5 text-text-03 opacity-75 hover:bg-red-50 hover:text-red-600 hover:opacity-100 dark:hover:bg-red-950/30 transition-colors disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Brain Modal */}
      <WorkspaceBrainModal
        open={brainOpen}
        onOpenChange={setBrainOpen}
        workspace={workspace}
      />

      {/* Members Modal */}
      <WorkspaceMembersModal
        open={membersOpen}
        onOpenChange={setMembersOpen}
        workspace={workspace}
        onUpdated={async () => {
          await refreshWorkspace();
        }}
      />

      {/* Create Project in Workspace Modal */}
      <Modal open={newProjectOpen} onOpenChange={setNewProjectOpen}>
        <Modal.Content width="sm">
          <form onSubmit={handleCreateProject}>
            <Modal.Header
              title="New workspace project"
              description={`Organize shared chats and files inside ${workspace.name}.`}
              onClose={() => setNewProjectOpen(false)}
            />
            <Modal.Body>
              <div className="space-y-3 w-full">
              <div>
                <label className="block text-[13px] font-medium text-text-05 mb-1">
                  Project name
                </label>
                <input
                  type="text"
                  required
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Delivery Ops"
                  className="w-full rounded-12 border border-border-01 bg-background-tint-01 px-3 py-2 text-[13px] text-text-05 outline-none focus:border-[#343CED]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-text-05 mb-1">
                  Description (optional)
                </label>
                <textarea
                  rows={3}
                  value={projectDesc}
                  onChange={(e) => setProjectDesc(e.target.value)}
                  placeholder="What is this folder used for?"
                  className="w-full rounded-12 border border-border-01 bg-background-tint-01 px-3 py-2 text-[13px] text-text-05 outline-none focus:border-[#343CED]"
                />
              </div>
              </div>
            </Modal.Body>
            <Modal.Footer>
              <button
                type="button"
                onClick={() => setNewProjectOpen(false)}
                className="rounded-12 border border-border-01 px-4 py-2 text-[13px] font-medium text-text-04 hover:bg-background-tint-01"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingProject || !projectName.trim()}
                className="inline-flex items-center gap-1.5 rounded-12 bg-gradient-to-r from-[#2563EB] via-[#6D28D9] to-[#DB2777] px-4 py-2 text-[13px] font-semibold text-white shadow-sm disabled:opacity-50"
              >
                {creatingProject ? "Creating..." : "Create project"}
              </button>
            </Modal.Footer>
          </form>
        </Modal.Content>
      </Modal>

      {/* Edit / Delete Workspace Modal */}
      <Modal open={editOpen} onOpenChange={setEditOpen}>
        <Modal.Content width="sm">
          <form onSubmit={handleSaveEdit}>
            <Modal.Header
              title="Edit workspace"
              description="Update the workspace name or description, or remove it permanently."
              onClose={() => setEditOpen(false)}
            />
            <Modal.Body>
              <div className="space-y-3 w-full">
              <div>
                <label className="block text-[13px] font-medium text-text-05 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-12 border border-border-01 bg-background-tint-01 px-3 py-2 text-[13px] text-text-05 outline-none focus:border-[#343CED]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-text-05 mb-1">
                  Description (optional)
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full rounded-12 border border-border-01 bg-background-tint-01 px-3 py-2 text-[13px] text-text-05 outline-none focus:border-[#343CED]"
                />
              </div>
              </div>
            </Modal.Body>
            <Modal.Footer>
              <div className="w-full flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={deletingWorkspace}
                onClick={handleDeleteWorkspace}
                className="rounded-12 border border-red-200 px-3.5 py-2 text-[13px] font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30 disabled:opacity-50"
              >
                {deletingWorkspace ? "Deleting..." : "Delete workspace"}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-12 border border-border-01 px-4 py-2 text-[13px] font-medium text-text-04 hover:bg-background-tint-01"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || !editName.trim()}
                  className="inline-flex items-center gap-1 rounded-12 bg-[#343CED] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {savingEdit ? "Saving..." : "Save"}
                </button>
              </div>
              </div>
            </Modal.Footer>
          </form>
        </Modal.Content>
      </Modal>
    </div>
  );
}
