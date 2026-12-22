"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { SvgUsers } from "@opal/icons";
import { errorHandlingFetcher, skipRetryOnAuthError } from "@/lib/fetcher";
import {
  apiJson,
  DirectorySnapshotResponse,
  DirectoryUserView,
  GOVERNANCE_API_BASE,
  GovernanceGroup,
  GovernanceRoleKey,
} from "@/lib/access-governance";
import { toast } from "@/hooks/useToast";
import InviteUsersModal from "@/refresh-pages/admin/UsersPage/InviteUsersModal";
import {
  activateUser,
  cancelInvite,
  deactivateUser,
  deleteUser,
  setUserRole,
} from "@/refresh-pages/admin/UsersPage/svc";
import { UserRole } from "@/lib/types";
import { timeAgo } from "@opal/time";
import { cn } from "@opal/utils";
import {
  Check,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  MessageSquareOff,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";

type ActiveTab = "users" | "groups" | "models";
type KpiFilter =
  | "all"
  | "active30"
  | "inactive"
  | "cant_chat"
  | "invited"
  | "disabled"
  | "admins";

const AVATAR_GRADIENTS = [
  "bg-[#1A73E8]",
  "bg-[#4F46E5]",
  "bg-[#7C3AED]",
  "bg-[#0284C7]",
  "bg-[#2563EB]",
];

function getInitials(name: string, email: string): string {
  const clean = name.trim();
  if (clean.includes(" ")) {
    const parts = clean.split(/\s+/).filter(Boolean);
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return (clean.slice(0, 2) || email.slice(0, 2)).toUpperCase();
}

function avatarColorClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length]!;
}

function isWithinDays(iso: string | null, days: number): boolean {
  if (!iso) return false;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= days * 24 * 60 * 60 * 1000;
}

export default function MembersAndGroupsPage({
  initialTab = "users",
  initialCreateOpen = false,
  initialEditGroupId,
}: {
  initialTab?: ActiveTab;
  initialCreateOpen?: boolean;
  initialEditGroupId?: string;
}) {
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);

  const { data, isLoading, error, mutate } = useSWR<DirectorySnapshotResponse>(
    GOVERNANCE_API_BASE,
    errorHandlingFetcher,
    { onErrorRetry: skipRetryOnAuthError }
  );

  const users = useMemo(() => data?.users ?? [], [data?.users]);
  const groups = useMemo(() => data?.groups ?? [], [data?.groups]);
  const providers = useMemo(() => data?.providers ?? [], [data?.providers]);

  // Top modals / drawers state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [addMemberEmail, setAddMemberEmail] = useState("");
  const [addMemberGroupIds, setAddMemberGroupIds] = useState<string[]>([
    "role:member",
  ]);
  const [submittingMember, setSubmittingMember] = useState(false);
  const [syncingDirectory, setSyncingDirectory] = useState(false);

  // User group assignment editor modal
  const [editingUser, setEditingUser] = useState<DirectoryUserView | null>(
    null
  );
  const [editingUserGroupIds, setEditingUserGroupIds] = useState<string[]>([]);
  const [savingUserGroups, setSavingUserGroups] = useState(false);
  const [openMenuEmail, setOpenMenuEmail] = useState<string | null>(null);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);

  // Group create/edit modal
  const initialEditGroup = useMemo(() => {
    if (!initialEditGroupId) return null;
    return groups.find((g) => g.id === initialEditGroupId) ?? null;
  }, [groups, initialEditGroupId]);

  const [groupModalMode, setGroupModalMode] = useState<"create" | "edit" | null>(
    initialCreateOpen ? "create" : initialEditGroupId ? "edit" : null
  );
  const [editingGroupId, setEditingGroupId] = useState<string | null>(
    initialEditGroupId ?? null
  );
  const [groupName, setGroupName] = useState(initialEditGroup?.name ?? "");
  const [groupDescription, setGroupDescription] = useState(
    initialEditGroup?.description ?? ""
  );
  const [groupRoleKey, setGroupRoleKey] = useState<GovernanceRoleKey | "">(
    initialEditGroup?.role_key ?? ""
  );
  const [groupMembers, setGroupMembers] = useState<string[]>(
    initialEditGroup?.member_emails ?? []
  );
  const [groupProviderIds, setGroupProviderIds] = useState<number[]>(
    initialEditGroup?.allowed_provider_ids ?? []
  );
  const [savingGroup, setSavingGroup] = useState(false);

  // Users filters & pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [kpiFilter, setKpiFilter] = useState<KpiFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "Local" | "SSO">(
    "all"
  );
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [showDirectoryOnly, setShowDirectoryOnly] = useState(false);
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);
  const [groupSearch, setGroupSearch] = useState("");

  // Derived KPI counts matching the reference header strip
  const kpis = useMemo(() => {
    let active30 = 0;
    let inactive = 0;
    let cantChat = 0;
    let invited = 0;
    let disabled = 0;
    let admins = 0;
    for (const u of users) {
      if (u.status === "invited") invited += 1;
      if (u.status === "disabled") disabled += 1;
      if (!u.can_chat) cantChat += 1;
      if (u.role === UserRole.ADMIN) admins += 1;
      if (u.status === "active") {
        if (isWithinDays(u.last_activity_at, 30)) active30 += 1;
        else inactive += 1;
      }
    }
    return {
      all: users.length,
      active30,
      inactive,
      cantChat,
      invited,
      disabled,
      admins,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (!showDirectoryOnly && u.directory_only) return false;

      if (
        kpiFilter === "active30" &&
        !(u.status === "active" && isWithinDays(u.last_activity_at, 30))
      ) {
        return false;
      }
      if (
        kpiFilter === "inactive" &&
        !(u.status === "active" && !isWithinDays(u.last_activity_at, 30))
      ) {
        return false;
      }
      if (kpiFilter === "cant_chat" && u.can_chat) return false;
      if (kpiFilter === "invited" && u.status !== "invited") return false;
      if (kpiFilter === "disabled" && u.status !== "disabled") return false;
      if (kpiFilter === "admins" && u.role !== UserRole.ADMIN) return false;

      if (sourceFilter !== "all" && u.source !== sourceFilter) return false;
      if (roleFilter !== "all" && (u.role ?? "") !== roleFilter) return false;
      if (
        groupFilter !== "all" &&
        !u.groups.some((g) => g.id === groupFilter)
      ) {
        return false;
      }

      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.display_name.toLowerCase().includes(q) ||
        u.groups.some((g) => g.name.toLowerCase().includes(q))
      );
    });
  }, [
    groupFilter,
    kpiFilter,
    roleFilter,
    searchQuery,
    showDirectoryOnly,
    sourceFilter,
    users,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, pageSize, safePage]);

  const filteredGroups = useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
    );
  }, [groupSearch, groups]);

  const openCreateGroupModal = () => {
    setGroupModalMode("create");
    setEditingGroupId(null);
    setGroupName("");
    setGroupDescription("");
    setGroupRoleKey("");
    setGroupMembers([]);
    setGroupProviderIds([]);
  };

  const openEditGroupModal = (g: GovernanceGroup) => {
    setGroupModalMode("edit");
    setEditingGroupId(g.id);
    setGroupName(g.name);
    setGroupDescription(g.description);
    setGroupRoleKey(g.role_key ?? "");
    setGroupMembers(g.member_emails);
    setGroupProviderIds(g.allowed_provider_ids);
  };

  const handleSaveGroupModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) {
      toast.error("Group name is required");
      return;
    }
    setSavingGroup(true);
    try {
      if (groupModalMode === "create") {
        await apiJson<GovernanceGroup>(`${GOVERNANCE_API_BASE}/groups`, {
          method: "POST",
          body: JSON.stringify({
            name: groupName.trim(),
            description: groupDescription.trim(),
            role_key: groupRoleKey || null,
            member_emails: groupMembers,
            allowed_provider_ids: groupProviderIds,
          }),
        });
        toast.success(`Created group "${groupName.trim()}"`);
      } else if (groupModalMode === "edit" && editingGroupId) {
        const existingGroup = groups.find((g) => g.id === editingGroupId);
        await apiJson<GovernanceGroup>(
          `${GOVERNANCE_API_BASE}/groups/${encodeURIComponent(editingGroupId)}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              name: existingGroup?.is_system_role
                ? undefined
                : groupName.trim(),
              description: groupDescription.trim(),
              role_key: existingGroup?.is_system_role
                ? undefined
                : groupRoleKey || null,
              member_emails: groupMembers,
              allowed_provider_ids: groupProviderIds,
            }),
          }
        );
        toast.success(`Updated group "${groupName.trim()}"`);
      }
      setGroupModalMode(null);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save group");
    } finally {
      setSavingGroup(false);
    }
  };

  const handleDeleteGroup = async (g: GovernanceGroup) => {
    try {
      await apiJson(
        `${GOVERNANCE_API_BASE}/groups/${encodeURIComponent(g.id)}`,
        { method: "DELETE" }
      );
      toast.success(`Deleted group "${g.name}"`);
      await mutate();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete group"
      );
    }
  };

  const handleSyncEntra = async () => {
    setSyncingDirectory(true);
    try {
      await apiJson<DirectorySnapshotResponse>(
        `${GOVERNANCE_API_BASE}/sync-directory`,
        { method: "POST" }
      );
      await mutate();
      toast.success("Synced workspace directory and admin role bindings");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to sync directory"
      );
    } finally {
      setSyncingDirectory(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addMemberEmail.trim()) {
      toast.error("Select or enter a user email");
      return;
    }
    setSubmittingMember(true);
    try {
      await apiJson(`${GOVERNANCE_API_BASE}/members`, {
        method: "POST",
        body: JSON.stringify({
          email: addMemberEmail.trim(),
          group_ids: addMemberGroupIds,
        }),
      });
      setAddMemberOpen(false);
      setAddMemberEmail("");
      await mutate();
      toast.success("Added member to selected group(s)");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      setSubmittingMember(false);
    }
  };

  const handleSaveUserGroups = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUserGroups(true);
    try {
      await apiJson(
        `${GOVERNANCE_API_BASE}/users/${encodeURIComponent(editingUser.email)}/membership`,
        {
          method: "POST",
          body: JSON.stringify({ group_ids: editingUserGroupIds }),
        }
      );
      setEditingUser(null);
      await mutate();
      toast.success("Updated user group memberships");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update memberships"
      );
    } finally {
      setSavingUserGroups(false);
    }
  };

  const handleRoleChange = async (user: DirectoryUserView, role: UserRole) => {
    setBusyEmail(user.email);
    try {
      await setUserRole(user.email, role);
      await mutate();
      toast.success(`Updated ${user.display_name} to ${role}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update role");
    } finally {
      setBusyEmail(null);
    }
  };

  const handleToggleCanChat = async (user: DirectoryUserView) => {
    setOpenMenuEmail(null);
    setBusyEmail(user.email);
    try {
      await apiJson(
        `${GOVERNANCE_API_BASE}/users/${encodeURIComponent(user.email)}/membership`,
        {
          method: "POST",
          body: JSON.stringify({ can_chat: !user.can_chat }),
        }
      );
      await mutate();
      toast.success(
        user.can_chat
          ? `Disabled chat access for ${user.display_name}`
          : `Enabled chat access for ${user.display_name}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update chat access"
      );
    } finally {
      setBusyEmail(null);
    }
  };

  const handleUserLifecycle = async (
    user: DirectoryUserView,
    action: "activate" | "deactivate" | "delete" | "cancel_invite"
  ) => {
    setOpenMenuEmail(null);
    setBusyEmail(user.email);
    try {
      if (action === "activate") await activateUser(user.email);
      else if (action === "deactivate") await deactivateUser(user.email);
      else if (action === "delete") await deleteUser(user.email);
      else if (action === "cancel_invite") await cancelInvite(user.email);
      await mutate();
      toast.success("Updated user status");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update user status"
      );
    } finally {
      setBusyEmail(null);
    }
  };

  const handleToggleProviderGroup = async (
    providerId: number,
    group: GovernanceGroup
  ) => {
    const hasProvider = group.allowed_provider_ids.includes(providerId);
    const nextProviderIds = hasProvider
      ? group.allowed_provider_ids.filter((id) => id !== providerId)
      : [...group.allowed_provider_ids, providerId];
    try {
      await apiJson(
        `${GOVERNANCE_API_BASE}/groups/${encodeURIComponent(group.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ allowed_provider_ids: nextProviderIds }),
        }
      );
      await mutate();
      toast.success(
        `${hasProvider ? "Removed" : "Granted"} model access for ${group.name}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update model access"
      );
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Name",
      "Email",
      "Source",
      "Groups",
      "Role",
      "Status",
      "Can Chat",
      "Last Activity",
    ];
    const rows = filteredUsers.map((u) => [
      u.display_name,
      u.email,
      u.source,
      u.groups.map((g) => g.name).join("; "),
      u.role ?? "invited",
      u.status,
      u.can_chat ? "yes" : "no",
      u.last_activity_at ?? "",
    ]);
    const csv = [headers, ...rows]
      .map((line) =>
        line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "members-and-groups.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const editingTargetGroup = useMemo(
    () => groups.find((g) => g.id === editingGroupId) ?? null,
    [editingGroupId, groups]
  );

  return (
    <SettingsLayouts.Root width="full">
      <InviteUsersModal
        open={inviteOpen}
        onOpenChange={(open) => {
          setInviteOpen(open);
          if (!open) void mutate();
        }}
      />

      <SettingsLayouts.Header
        icon={SvgUsers}
        title="Members & groups"
        description="Who can sign in, their roles, and the groups that decide their models."
        rightChildren={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncingDirectory}
              onClick={() => void handleSyncEntra()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white/85 dark:bg-white/[0.08] backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-[#111827] dark:text-[#E5E7EB] hover:border-[#4285F4]/60 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5 text-[#4285F4]",
                  syncingDirectory && "animate-spin"
                )}
              />
              Sync from Entra
            </button>
            <button
              type="button"
              onClick={() => {
                setAddMemberEmail(users[0]?.email ?? "");
                setAddMemberGroupIds(["role:member"]);
                setAddMemberOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white/85 dark:bg-white/[0.08] backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-[#111827] dark:text-[#E5E7EB] hover:border-[#9B72CB]/60 transition cursor-pointer"
            >
              <Users className="h-3.5 w-3.5 text-[#475569] dark:text-[#CBD5E1]" />
              Add member
            </button>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Invite local user
            </button>
          </div>
        }
        divider={false}
      >
        {/* Clean Sub-Tabs */}
        <div className="flex items-center gap-2 border-b border-[#E2E8F0]/80 dark:border-white/10">
          {(
            [
              { id: "users", label: "Users" },
              { id: "groups", label: "Groups" },
              { id: "models", label: "Model access" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "text-[#111827] dark:text-white"
                    : "text-[#64748B] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-white"
                )}
              >
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute bottom-0 inset-x-1 h-0.5 rounded-full bg-[#1A73E8]" />
                )}
              </button>
            );
          })}
        </div>
      </SettingsLayouts.Header>

      <SettingsLayouts.Body>
        {error && (
          <div className="mb-4 rounded-2xl border border-rose-300/70 bg-rose-50/80 dark:bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200">
            Failed to load workspace directory from access governance API.
          </div>
        )}

        {/* ── TAB 1: USERS ───────────────────────────────────────────────── */}
        {activeTab === "users" && (
          <div className="flex flex-col gap-3.5 pb-10">
            {/* KPI Status Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {(
                [
                  {
                    id: "all",
                    count: kpis.all,
                    label: "All users",
                    dot: "bg-[#4285F4]",
                  },
                  {
                    id: "active30",
                    count: kpis.active30,
                    label: "Active · 30 d",
                    dot: "bg-emerald-500",
                  },
                  {
                    id: "inactive",
                    count: kpis.inactive,
                    label: "Inactive",
                    dot: "bg-amber-500",
                  },
                  {
                    id: "cant_chat",
                    count: kpis.cantChat,
                    label: "Can't chat",
                    dot: "bg-rose-500",
                  },
                  {
                    id: "invited",
                    count: kpis.invited,
                    label: "Invited",
                    dot: "bg-amber-400",
                  },
                  {
                    id: "disabled",
                    count: kpis.disabled,
                    label: "Disabled",
                    dot: "bg-rose-500",
                  },
                  {
                    id: "admins",
                    count: kpis.admins,
                    label: "Admins",
                    dot: "bg-[#8B5CF6]",
                  },
                ] as const
              ).map((kpi) => {
                const selected = kpiFilter === kpi.id;
                return (
                  <button
                    key={kpi.id}
                    type="button"
                    onClick={() => {
                      setKpiFilter(kpi.id);
                      setPage(1);
                    }}
                    className={cn(
                      "rounded-xl border px-3 py-2 text-left transition-all cursor-pointer backdrop-blur-md",
                      selected
                        ? "bg-white/95 dark:bg-white/[0.12] border-[#1A73E8] ring-2 ring-[#1A73E8]/20 shadow-2xs"
                        : "bg-white/75 dark:bg-white/[0.04] border-white/80 dark:border-white/10 hover:border-[#4285F4]/40"
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold tabular-nums text-[#111827] dark:text-white">
                        {kpi.count}
                      </span>
                      <span className={cn("h-1.5 w-1.5 rounded-full", kpi.dot)} />
                      <span className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] truncate">
                        {kpi.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Search & Filters */}
            <div className="flex flex-col gap-2">
              <section className="rounded-2xl border border-white/75 dark:border-white/10 bg-white/65 dark:bg-white/[0.03] backdrop-blur-md p-2.5 flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#64748B]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search name, e-mail, group..."
                    className="w-full h-9 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white/90 dark:bg-white/[0.05] pl-8 pr-3 text-xs text-[#111827] dark:text-white outline-none focus:border-[#1A73E8]"
                  />
                </div>

                <select
                  aria-label="Filter by source"
                  value={sourceFilter}
                  onChange={(e) => {
                    setSourceFilter(
                      e.target.value as "all" | "Local" | "SSO"
                    );
                    setPage(1);
                  }}
                  className="h-9 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white/90 dark:bg-[#141A29] px-2.5 text-xs font-medium text-[#111827] dark:text-white"
                >
                  <option value="all">Source: All</option>
                  <option value="SSO">Source: SSO</option>
                  <option value="Local">Source: Local</option>
                </select>

                <select
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white/90 dark:bg-[#141A29] px-2.5 text-xs font-medium text-[#111827] dark:text-white"
                >
                  <option value="all">Role: All</option>
                  <option value={UserRole.ADMIN}>Role: ADMIN</option>
                  <option value={UserRole.BASIC}>Role: BASIC</option>
                  <option value={UserRole.GLOBAL_CURATOR}>
                    Role: GLOBAL_CURATOR
                  </option>
                </select>

                <select
                  aria-label="Filter by group"
                  value={groupFilter}
                  onChange={(e) => {
                    setGroupFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white/90 dark:bg-[#141A29] px-2.5 text-xs font-medium text-[#111827] dark:text-white max-w-[180px]"
                >
                  <option value="all">Group: All</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      Group: {g.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white/85 dark:bg-white/[0.06] px-3 text-xs font-semibold text-[#374151] dark:text-[#E5E7EB] hover:border-[#1A73E8] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
              </section>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showDirectoryOnly}
                    onChange={(e) => setShowDirectoryOnly(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#1A73E8]"
                  />
                  <span>Show directory-only accounts</span>
                </label>
                <span className="tabular-nums">
                  {filteredUsers.length} users ·{" "}
                  {data?.directory_only_hidden_count ?? 0} directory-only
                  hidden
                </span>
              </div>
            </div>

            {/* Users Data Table */}
            <section className="rounded-2xl border border-white/75 dark:border-white/10 bg-white/75 dark:bg-white/[0.04] backdrop-blur-md overflow-visible">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0]/80 dark:border-white/10 text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      <th className="py-2.5 pl-4 pr-3">Name</th>
                      <th className="py-2.5 px-3">Source</th>
                      <th className="py-2.5 px-3">Groups</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Last activity</th>
                      <th className="py-2.5 pl-3 pr-4 text-right w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/60 dark:divide-white/[0.06] text-xs">
                    {isLoading ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-10 text-center text-[#64748B]"
                        >
                          Loading directory…
                        </td>
                      </tr>
                    ) : pagedUsers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-10 text-center text-[#64748B]"
                        >
                          No members match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      pagedUsers.map((row) => {
                        const isBusy = busyEmail === row.email;
                        return (
                          <tr
                            key={row.email}
                            className="hover:bg-[#F8FAFC]/80 dark:hover:bg-white/[0.03] transition-colors"
                          >
                            <td className="py-2.5 pl-4 pr-3">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={cn(
                                    "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white shadow-2xs",
                                    avatarColorClass(row.email)
                                  )}
                                >
                                  {getInitials(row.display_name, row.email)}
                                </span>
                                <div className="min-w-0 truncate">
                                  <span className="font-semibold text-[#111827] dark:text-white mr-1.5">
                                    {row.display_name}
                                  </span>
                                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                                    {row.email}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              <span
                                className={cn(
                                  "rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold",
                                  row.source === "SSO"
                                    ? "bg-[#E8F0FE] text-[#1967D2] dark:bg-[#4285F4]/20 dark:text-[#93C5FD]"
                                    : "bg-[#F3E8FD] text-[#7E22CE] dark:bg-[#9B72CB]/20 dark:text-[#D8B4FE]"
                                )}
                              >
                                {row.source}
                              </span>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap items-center gap-1">
                                {row.groups.length === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingUser(row);
                                      setEditingUserGroupIds([]);
                                    }}
                                    className="rounded-full border border-dashed border-[#CBD5E1] dark:border-white/20 px-2 py-0.5 text-[10.5px] text-[#64748B] hover:border-[#1A73E8] hover:text-[#1A73E8] cursor-pointer"
                                  >
                                    + Assign
                                  </button>
                                ) : (
                                  row.groups.map((g) => (
                                    <button
                                      key={g.id}
                                      type="button"
                                      onClick={() => {
                                        setEditingUser(row);
                                        setEditingUserGroupIds(
                                          row.groups.map((x) => x.id)
                                        );
                                      }}
                                      className="rounded-full border border-[#DCE3EE] dark:border-white/15 bg-white/85 dark:bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] font-medium text-[#334155] dark:text-[#E5E7EB] hover:border-[#1A73E8] cursor-pointer"
                                    >
                                      {g.name}
                                    </button>
                                  ))
                                )}
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              {row.role ? (
                                <select
                                  aria-label={`Role for ${row.email}`}
                                  disabled={isBusy}
                                  value={row.role}
                                  onChange={(e) =>
                                    void handleRoleChange(
                                      row,
                                      e.target.value as UserRole
                                    )
                                  }
                                  className={cn(
                                    "rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide outline-none cursor-pointer",
                                    row.role === UserRole.ADMIN
                                      ? "border-[#CBD5E1] bg-[#E2E8F0]/80 text-[#0F172A] dark:border-white/20 dark:bg-white/15 dark:text-white"
                                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] dark:border-white/15 dark:bg-white/[0.05] dark:text-[#CBD5E1]"
                                  )}
                                >
                                  <option value={UserRole.BASIC}>BASIC</option>
                                  <option value={UserRole.ADMIN}>ADMIN</option>
                                  <option value={UserRole.GLOBAL_CURATOR}>
                                    CURATOR
                                  </option>
                                </select>
                              ) : (
                                <span className="rounded-full bg-[#F1F5F9] dark:bg-white/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#64748B]">
                                  INVITED
                                </span>
                              )}
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-1">
                                <span
                                  className={cn(
                                    "rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold capitalize",
                                    row.status === "active"
                                      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                      : row.status === "invited"
                                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                        : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                                  )}
                                >
                                  {row.status}
                                </span>
                                {!row.can_chat && row.status === "active" && (
                                  <span
                                    title="Chat access disabled"
                                    className="inline-flex items-center rounded-full bg-rose-500/10 p-1 text-rose-600 dark:text-rose-300"
                                  >
                                    <MessageSquareOff className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="text-[11px] text-[#475569] dark:text-[#94A3B8]">
                                {row.last_activity_at
                                  ? timeAgo(row.last_activity_at) ?? "—"
                                  : "—"}
                              </div>
                              {row.failed_tries > 0 && (
                                <div className="text-[10px] font-medium text-rose-600 dark:text-rose-400">
                                  {row.failed_tries} of {row.total_tries} tries
                                  failed (
                                  {row.last_error_reason ?? "provider error"})
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 pl-3 pr-4 text-right relative">
                              <button
                                type="button"
                                aria-label={`Actions for ${row.email}`}
                                disabled={isBusy}
                                onClick={() =>
                                  setOpenMenuEmail((cur) =>
                                    cur === row.email ? null : row.email
                                  )
                                }
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-white/10 cursor-pointer"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>

                              {openMenuEmail === row.email && (
                                <div className="absolute right-4 top-9 z-30 w-48 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#161C2E] shadow-xl py-1.5 text-left text-xs">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuEmail(null);
                                      setEditingUser(row);
                                      setEditingUserGroupIds(
                                        row.groups.map((g) => g.id)
                                      );
                                    }}
                                    className="w-full px-3 py-1.5 hover:bg-[#F1F5F9] dark:hover:bg-white/10 text-[#111827] dark:text-white cursor-pointer text-left"
                                  >
                                    Edit groups &amp; roles
                                  </button>
                                  {row.status === "invited" ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleUserLifecycle(
                                          row,
                                          "cancel_invite"
                                        )
                                      }
                                      className="w-full px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-600 dark:text-rose-300 cursor-pointer text-left"
                                    >
                                      Cancel invite
                                    </button>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleToggleCanChat(row)
                                        }
                                        className="w-full px-3 py-1.5 hover:bg-[#F1F5F9] dark:hover:bg-white/10 text-[#111827] dark:text-white cursor-pointer text-left"
                                      >
                                        {row.can_chat
                                          ? "Mark Can't Chat"
                                          : "Allow Chat Access"}
                                      </button>
                                      {row.status === "active" ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleUserLifecycle(
                                              row,
                                              "deactivate"
                                            )
                                          }
                                          className="w-full px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-600 dark:text-rose-300 cursor-pointer text-left"
                                        >
                                          Disable user
                                        </button>
                                      ) : (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleUserLifecycle(
                                                row,
                                                "activate"
                                              )
                                            }
                                            className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-pointer text-left"
                                          >
                                            Activate user
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleUserLifecycle(
                                                row,
                                                "delete"
                                              )
                                            }
                                            className="w-full px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-600 dark:text-rose-300 cursor-pointer text-left"
                                          >
                                            Delete user
                                          </button>
                                        </>
                                      )}
                                    </>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="px-4 py-2.5 border-t border-[#E2E8F0]/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <div className="flex items-center gap-2">
                  <span>
                    Showing{" "}
                    {filteredUsers.length === 0
                      ? 0
                      : (safePage - 1) * pageSize + 1}
                    –{Math.min(safePage * pageSize, filteredUsers.length)} of{" "}
                    {filteredUsers.length} users
                  </span>
                  <span className="ml-2">Per page</span>
                  <select
                    aria-label="Per page"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="h-7 rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white/90 dark:bg-[#141A29] px-2 text-xs text-[#111827] dark:text-white"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 w-7 rounded-lg border border-[#DCE3EE] dark:border-white/15 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    ‹
                  </button>
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                    .slice(0, 5)
                    .map((pNum) => (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => setPage(pNum)}
                        className={cn(
                          "h-7 min-w-7 px-2 rounded-lg text-xs font-semibold cursor-pointer",
                          safePage === pNum
                            ? "bg-[#1A73E8] text-white"
                            : "border border-[#DCE3EE] dark:border-white/15 text-[#475569] dark:text-[#CBD5E1]"
                        )}
                      >
                        {pNum}
                      </button>
                    ))}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 w-7 rounded-lg border border-[#DCE3EE] dark:border-white/15 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    ›
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ── TAB 2: GROUPS ──────────────────────────────────────────────── */}
        {activeTab === "groups" && (
          <div className="flex flex-col gap-4 pb-10">
            <section className="rounded-2xl border border-white/75 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] backdrop-blur-md p-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  type="text"
                  value={groupSearch}
                  onChange={(e) => setGroupSearch(e.target.value)}
                  placeholder="Search groups..."
                  className="w-full h-9 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white/90 dark:bg-white/[0.05] pl-8 pr-3 text-xs text-[#111827] dark:text-white outline-none focus:border-[#1A73E8]"
                />
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={"/admin/roles" as Route}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white/85 dark:bg-white/[0.06] px-3 text-xs font-semibold text-[#1A73E8] dark:text-[#93C5FD] hover:border-[#1A73E8]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Configure Role Matrix →
                </Link>
                <button
                  type="button"
                  onClick={openCreateGroupModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] px-3.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Group
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-white/75 dark:border-white/10 bg-white/75 dark:bg-white/[0.04] backdrop-blur-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0]/80 dark:border-white/10 text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      <th className="py-2.5 pl-4 pr-3">Group</th>
                      <th className="py-2.5 px-3">Role Link</th>
                      <th className="py-2.5 px-3">Members</th>
                      <th className="py-2.5 px-3">Model Scopes</th>
                      <th className="py-2.5 px-3">Updated</th>
                      <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/60 dark:divide-white/[0.06] text-xs">
                    {isLoading ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 text-center text-[#64748B]"
                        >
                          Loading groups…
                        </td>
                      </tr>
                    ) : filteredGroups.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 text-center text-[#64748B]"
                        >
                          No groups match your search.
                        </td>
                      </tr>
                    ) : (
                      filteredGroups.map((g) => (
                        <tr key={g.id}>
                          <td className="py-3 pl-4 pr-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={cn(
                                  "inline-flex h-8 w-8 items-center justify-center rounded-xl",
                                  g.is_system_role
                                    ? "bg-[#E8F0FE] text-[#1A73E8] dark:bg-[#4285F4]/20 dark:text-[#93C5FD]"
                                    : "bg-[#F3E8FD] text-[#7E22CE] dark:bg-[#9B72CB]/20 dark:text-[#D8B4FE]"
                                )}
                              >
                                <Users className="h-4 w-4" />
                              </span>
                              <div>
                                <div className="font-semibold text-[#111827] dark:text-white">
                                  {g.name}
                                </div>
                                {g.description && (
                                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                                    {g.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            {g.role_key ? (
                              <span className="rounded-full bg-[#E8F0FE] dark:bg-[#4285F4]/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1967D2] dark:text-[#93C5FD] capitalize">
                                {g.role_key}
                              </span>
                            ) : (
                              <span className="text-[#94A3B8]">Custom</span>
                            )}
                          </td>
                          <td className="py-3 px-3 tabular-nums font-semibold text-[#111827] dark:text-white">
                            {g.member_emails.length}
                          </td>
                          <td className="py-3 px-3 tabular-nums text-[#475569] dark:text-[#CBD5E1]">
                            {g.allowed_provider_ids.length} providers
                          </td>
                          <td className="py-3 px-3 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            {timeAgo(g.updated_at) ?? "just now"}
                          </td>
                          <td className="py-3 pl-3 pr-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditGroupModal(g)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#DCE3EE] dark:border-white/15 px-2.5 py-1 text-[11px] font-semibold text-[#374151] dark:text-[#E5E7EB] hover:border-[#1A73E8] cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" /> Edit
                              </button>
                              {!g.is_system_role && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteGroup(g)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-500/30 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ── TAB 3: MODEL ACCESS ────────────────────────────────────────── */}
        {activeTab === "models" && (
          <div className="flex flex-col gap-4 pb-10">
            <section className="rounded-2xl border border-white/75 dark:border-white/10 bg-white/75 dark:bg-white/[0.04] backdrop-blur-md p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#111827] dark:text-white">
                  Model access by group
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  Toggle which groups can chat with each model provider, or manage
                  provider credentials directly.
                </p>
              </div>
              <Link
                href="/admin/configuration/language-models"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                <Cpu className="h-3.5 w-3.5" />
                Manage Providers <ExternalLink className="h-3 w-3" />
              </Link>
            </section>

            <section className="rounded-2xl border border-white/75 dark:border-white/10 bg-white/75 dark:bg-white/[0.04] backdrop-blur-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0]/80 dark:border-white/10 text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      <th className="py-2.5 pl-4 pr-3">LLM Provider</th>
                      <th className="py-2.5 px-3">Visible Models</th>
                      <th className="py-2.5 px-3">Scope</th>
                      <th className="py-2.5 pl-3 pr-4">
                        Group Model Access (click to toggle)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]/60 dark:divide-white/[0.06] text-xs">
                    {isLoading ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-10 text-center text-[#64748B]"
                        >
                          Loading providers…
                        </td>
                      </tr>
                    ) : providers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-10 text-center text-[#64748B]"
                        >
                          No LLM providers configured yet.
                        </td>
                      </tr>
                    ) : (
                      providers.map((prov) => (
                        <tr key={prov.id}>
                          <td className="py-3 pl-4 pr-3 font-semibold text-[#111827] dark:text-white">
                            {prov.name || prov.provider}
                            <span className="ml-2 text-[10.5px] font-mono text-[#64748B]">
                              {prov.provider}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[#475569] dark:text-[#CBD5E1]">
                            {prov.visible_models.slice(0, 3).join(", ") || "—"}
                            {prov.visible_models.length > 3 &&
                              ` +${prov.visible_models.length - 3}`}
                          </td>
                          <td className="py-3 px-3">
                            {prov.is_public ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" /> Public
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:text-amber-300">
                                Scoped
                              </span>
                            )}
                          </td>
                          <td className="py-3 pl-3 pr-4">
                            <div className="flex flex-wrap gap-1.5">
                              {groups.map((grp) => {
                                const enabled =
                                  grp.allowed_provider_ids.includes(prov.id);
                                return (
                                  <button
                                    key={grp.id}
                                    type="button"
                                    onClick={() =>
                                      void handleToggleProviderGroup(
                                        prov.id,
                                        grp
                                      )
                                    }
                                    className={cn(
                                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold transition cursor-pointer",
                                      enabled
                                        ? "border-[#1A73E8] bg-[#E8F0FE] text-[#1967D2] dark:bg-[#4285F4]/25 dark:text-[#93C5FD]"
                                        : "border-[#DCE3EE] dark:border-white/15 bg-white/70 dark:bg-white/[0.04] text-[#64748B] hover:border-[#4285F4]"
                                    )}
                                  >
                                    {enabled && <Check className="h-3 w-3" />}
                                    {grp.name}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </SettingsLayouts.Body>

      {/* ── MODAL: ADD MEMBER ───────────────────────────────────────────── */}
      {addMemberOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/60 dark:border-white/15 bg-white/95 dark:bg-[#141A29]/95 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                Add member to groups
              </h3>
              <button
                type="button"
                onClick={() => setAddMemberOpen(false)}
                className="text-[#64748B] hover:text-[#111827] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddMember} className="flex flex-col gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Workspace user
                </label>
                <select
                  value={addMemberEmail}
                  onChange={(e) => setAddMemberEmail(e.target.value)}
                  className="w-full h-9 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#1A2235] px-3 text-xs text-[#111827] dark:text-white"
                >
                  {users.map((u) => (
                    <option key={u.email} value={u.email}>
                      {u.display_name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Assign to groups
                </span>
                <div className="max-h-44 overflow-y-auto flex flex-col gap-1.5 border border-[#E2E8F0] dark:border-white/10 rounded-xl p-2.5">
                  {groups.map((g) => {
                    const checked = addMemberGroupIds.includes(g.id);
                    return (
                      <label
                        key={g.id}
                        className="flex items-center gap-2 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setAddMemberGroupIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== g.id)
                                : [...prev, g.id]
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#1A73E8]"
                        />
                        <span className="font-medium text-[#111827] dark:text-white">
                          {g.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setAddMemberOpen(false)}
                  className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#64748B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingMember}
                  className="rounded-xl bg-[#1A73E8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1557B0] cursor-pointer disabled:opacity-50"
                >
                  {submittingMember ? "Saving…" : "Add Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: EDIT USER GROUPS ─────────────────────────────────────── */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/60 dark:border-white/15 bg-white/95 dark:bg-[#141A29]/95 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  Groups for {editingUser.display_name}
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  {editingUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-[#64748B] hover:text-[#111827] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleSaveUserGroups}
              className="flex flex-col gap-3"
            >
              <div className="max-h-56 overflow-y-auto flex flex-col gap-1.5 border border-[#E2E8F0] dark:border-white/10 rounded-xl p-3">
                {groups.map((g) => {
                  const checked = editingUserGroupIds.includes(g.id);
                  return (
                    <label
                      key={g.id}
                      className="flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEditingUserGroupIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== g.id)
                                : [...prev, g.id]
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#1A73E8]"
                        />
                        <span className="font-medium text-[#111827] dark:text-white">
                          {g.name}
                        </span>
                      </span>
                      {g.role_key && (
                        <span className="text-[10px] font-semibold text-[#1A73E8]">
                          role:{g.role_key}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#64748B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUserGroups}
                  className="rounded-xl bg-[#1A73E8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1557B0] cursor-pointer disabled:opacity-50"
                >
                  {savingUserGroups ? "Saving…" : "Save Memberships"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: CREATE / EDIT GROUP ──────────────────────────────────── */}
      {groupModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/60 dark:border-white/15 bg-white/95 dark:bg-[#141A29]/95 p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                {groupModalMode === "create"
                  ? "Create Group"
                  : `Edit Group: ${editingTargetGroup?.name ?? groupName}`}
              </h3>
              <button
                type="button"
                onClick={() => setGroupModalMode(null)}
                className="text-[#64748B] hover:text-[#111827] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleSaveGroupModal}
              className="flex flex-col gap-3"
            >
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Group Name
                </label>
                <input
                  type="text"
                  disabled={Boolean(editingTargetGroup?.is_system_role)}
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. My Test, QBA - Sales, Finance"
                  className="w-full h-9 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#1A2235] px-3 text-xs text-[#111827] dark:text-white disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={groupDescription}
                  onChange={(e) => setGroupDescription(e.target.value)}
                  placeholder="Optional description..."
                  className="w-full h-9 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#1A2235] px-3 text-xs text-[#111827] dark:text-white"
                />
              </div>

              {!editingTargetGroup?.is_system_role && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Linked Admin Panel Role (optional)
                  </label>
                  <select
                    value={groupRoleKey}
                    onChange={(e) =>
                      setGroupRoleKey(
                        e.target.value as GovernanceRoleKey | ""
                      )
                    }
                    className="w-full h-9 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#1A2235] px-3 text-xs text-[#111827] dark:text-white"
                  >
                    <option value="">None (model access group only)</option>
                    <option value="member">Member (role:member)</option>
                    <option value="editor">Editor (role:editor)</option>
                    <option value="admin">Admin (role:admin)</option>
                  </select>
                </div>
              )}

              <div>
                <span className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Members ({groupMembers.length})
                </span>
                <div className="max-h-36 overflow-y-auto flex flex-col gap-1 border border-[#E2E8F0] dark:border-white/10 rounded-xl p-2.5">
                  {users.map((u) => {
                    const low = u.email.toLowerCase();
                    const checked = groupMembers.includes(low);
                    return (
                      <label
                        key={u.email}
                        className="flex items-center gap-2 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setGroupMembers((prev) =>
                              checked
                                ? prev.filter((e) => e !== low)
                                : [...prev, low]
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#1A73E8]"
                        />
                        <span className="font-medium text-[#111827] dark:text-white">
                          {u.display_name}
                        </span>
                        <span className="text-[11px] text-[#64748B]">
                          {u.email}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Allowed LLM Providers ({groupProviderIds.length})
                </span>
                <div className="max-h-32 overflow-y-auto flex flex-col gap-1 border border-[#E2E8F0] dark:border-white/10 rounded-xl p-2.5">
                  {providers.length === 0 ? (
                    <span className="text-xs text-[#64748B]">
                      No LLM providers configured.
                    </span>
                  ) : (
                    providers.map((p) => {
                      const checked = groupProviderIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex items-center gap-2 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setGroupProviderIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== p.id)
                                  : [...prev, p.id]
                              )
                            }
                            className="h-3.5 w-3.5 accent-[#1A73E8]"
                          />
                          <span className="font-medium text-[#111827] dark:text-white">
                            {p.name || p.provider}
                          </span>
                          <span className="text-[11px] font-mono text-[#64748B]">
                            {p.provider}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setGroupModalMode(null)}
                  className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#64748B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingGroup}
                  className="rounded-xl bg-[#1A73E8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1557B0] cursor-pointer disabled:opacity-50"
                >
                  {savingGroup
                    ? "Saving…"
                    : groupModalMode === "create"
                      ? "Create Group"
                      : "Save Group"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </SettingsLayouts.Root>
  );
}
