"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { ADMIN_ROUTES } from "@/lib/admin-routes";
import { errorHandlingFetcher, skipRetryOnAuthError } from "@/lib/fetcher";
import {
  apiJson,
  DirectorySnapshotResponse,
  GOVERNANCE_API_BASE,
  GOVERNANCE_PERMISSION_CATALOG,
  GOVERNANCE_PERMISSION_SECTIONS,
  GovernanceRoleKey,
} from "@/lib/access-governance";
import { toast } from "@/hooks/useToast";
import { Search } from "lucide-react";

const ROLE_COLUMNS: { key: GovernanceRoleKey; label: string }[] = [
  { key: "member", label: "Member" },
  { key: "editor", label: "Editor" },
  { key: "admin", label: "Admin" },
];

export default function RolesAdminPage() {
  const route = ADMIN_ROUTES.ROLES;

  const { data, isLoading, error, mutate } = useSWR<DirectorySnapshotResponse>(
    GOVERNANCE_API_BASE,
    errorHandlingFetcher,
    { onErrorRetry: skipRetryOnAuthError }
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [togglingCell, setTogglingCell] = useState<string | null>(null);

  const rolePermissions = data?.role_permissions;
  const roleMemberCounts = data?.role_member_counts;

  const filteredPermissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return GOVERNANCE_PERMISSION_CATALOG;
    return GOVERNANCE_PERMISSION_CATALOG.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.key.toLowerCase().includes(q) ||
        p.detail.toLowerCase().includes(q) ||
        p.section.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleTogglePermission = async (
    roleKey: GovernanceRoleKey,
    permissionKey: string
  ) => {
    if (!data) return;
    const currentEnabled = Boolean(rolePermissions?.[roleKey]?.[permissionKey]);
    const nextEnabled = !currentEnabled;
    const cellId = `${roleKey}:${permissionKey}`;
    setTogglingCell(cellId);

    // Optimistic cache update
    await mutate(
      (current) => {
        if (!current) return current;
        return {
          ...current,
          role_permissions: {
            ...current.role_permissions,
            [roleKey]: {
              ...current.role_permissions[roleKey],
              [permissionKey]: nextEnabled,
            },
          },
        };
      },
      { revalidate: false }
    );

    try {
      await apiJson(`${GOVERNANCE_API_BASE}/roles/${roleKey}/permissions`, {
        method: "PUT",
        body: JSON.stringify({
          permission: permissionKey,
          enabled: nextEnabled,
        }),
      });
      await mutate();
      toast.success(
        `${nextEnabled ? "Granted" : "Revoked"} ${permissionKey} for ${roleKey}`
      );
    } catch (err) {
      await mutate();
      toast.error(
        err instanceof Error ? err.message : "Failed to update permission"
      );
    } finally {
      setTogglingCell(null);
    }
  };

  return (
    <SettingsLayouts.Root width="full">
      <SettingsLayouts.Header
        icon={route.icon}
        title={route.title}
        description="What each role may do in this admin panel."
        divider={false}
      />

      <SettingsLayouts.Body>
        <div className="flex flex-col gap-5 pb-12 max-w-6xl">
          {error && (
            <div className="rounded-2xl border border-rose-300/70 bg-rose-50/80 dark:bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200">
              Failed to load role permissions from{" "}
              <code className="font-mono">{GOVERNANCE_API_BASE}</code>.
            </div>
          )}

          {/* ── Card 1: Which roles apply where ───────────────────────────── */}
          <section className="rounded-2xl border border-white/75 dark:border-white/10 bg-white/75 dark:bg-white/[0.04] backdrop-blur-md p-5 flex flex-col gap-3">
            <h2 className="text-sm font-bold text-[#111827] dark:text-white">
              Which roles apply where
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs leading-relaxed">
              <div className="flex flex-col gap-2">
                <span className="inline-flex w-fit items-center rounded-full bg-[#1A73E8] text-white px-2.5 py-0.5 text-[11px] font-semibold">
                  Admin panel roles
                </span>
                <p className="text-[#475569] dark:text-[#CBD5E1]">
                  <strong className="text-[#111827] dark:text-white">
                    Member, Editor and Admin
                  </strong>{" "}
                  decide what someone may do in{" "}
                  <strong className="text-[#111827] dark:text-white">
                    this admin panel
                  </strong>
                  . Give a role by adding the person, or one of their groups, to{" "}
                  <code className="font-mono text-[#111827] dark:text-white">
                    role:member
                  </code>
                  ,{" "}
                  <code className="font-mono text-[#111827] dark:text-white">
                    role:editor
                  </code>{" "}
                  or{" "}
                  <code className="font-mono text-[#111827] dark:text-white">
                    role:admin
                  </code>{" "}
                  in{" "}
                  <Link
                    href={"/admin/groups" as Route}
                    className="font-semibold text-[#1A73E8] dark:text-[#93C5FD] hover:underline"
                  >
                    Members &amp; Groups
                  </Link>
                  . Which models someone can chat with is decided by their
                  groups, not by these roles.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <span className="inline-flex w-fit items-center rounded-full bg-[#E2E8F0] dark:bg-white/12 text-[#334155] dark:text-[#E2E8F0] px-2.5 py-0.5 text-[11px] font-semibold">
                  Chat roles
                </span>
                <p className="text-[#475569] dark:text-[#CBD5E1]">
                  <strong className="text-[#111827] dark:text-white">
                    User and Admin
                  </strong>{" "}
                  live in the chat itself. They only decide the few chat
                  permissions that differ by role: sharing prompts and agents
                  with everyone, creating and sharing MCP servers, the people
                  picker and remote agents. Everyone signs in as a chat User;
                  chat Admin comes from the sign-in provider (an Entra app
                  role), not from this page. A chat role gives no access to this
                  panel, and an admin panel role changes nothing in the chat.
                </p>
              </div>
            </div>
          </section>

          {/* ── Card 2: Permissions Matrix ────────────────────────────────── */}
          <section className="rounded-2xl border border-white/75 dark:border-white/10 bg-white/75 dark:bg-white/[0.04] backdrop-blur-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0]/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-2.5">
                <h2 className="text-sm font-bold text-[#111827] dark:text-white">
                  Permissions
                </h2>
                <div className="relative w-72 max-w-full">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#64748B]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search permissions..."
                    className="w-full h-8 rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white/90 dark:bg-white/[0.05] pl-8 pr-3 text-xs text-[#111827] dark:text-white outline-none focus:border-[#1A73E8]"
                  />
                </div>
              </div>

              <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {filteredPermissions.length} permissions
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0]/80 dark:border-white/10 text-[11px]">
                    <th className="py-3 pl-5 pr-4 font-semibold text-[#64748B] dark:text-[#94A3B8] min-w-[360px]">
                      Permission
                    </th>

                    {ROLE_COLUMNS.map((col) => {
                      const roleMap = rolePermissions?.[col.key] ?? {};
                      const enabledCount = GOVERNANCE_PERMISSION_CATALOG.filter(
                        (p) => Boolean(roleMap[p.key])
                      ).length;
                      const memberCount = roleMemberCounts?.[col.key] ?? 0;

                      return (
                        <th
                          key={col.key}
                          className="py-3 px-4 text-center min-w-[130px]"
                        >
                          <div className="font-bold text-[#111827] dark:text-white">
                            {col.label}
                          </div>
                          <div className="text-[10px] font-normal text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
                            {memberCount} members · {enabledCount} of{" "}
                            {GOVERNANCE_PERMISSION_CATALOG.length} on
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E2E8F0]/60 dark:divide-white/[0.06] text-xs">
                  {GOVERNANCE_PERMISSION_SECTIONS.map((sectionName) => {
                    const sectionPerms = filteredPermissions.filter(
                      (p) => p.section === sectionName
                    );
                    if (sectionPerms.length === 0) return null;

                    return (
                      <React.Fragment key={sectionName}>
                        <tr>
                          <td
                            colSpan={4}
                            className="py-2 pl-5 pr-5 bg-[#F1F5F9]/80 dark:bg-white/[0.04] text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8]"
                          >
                            {sectionName}
                          </td>
                        </tr>

                        {sectionPerms.map((perm) => (
                          <tr
                            key={perm.key}
                            className="hover:bg-[#F8FAFC]/60 dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-3 pl-5 pr-4">
                              <div className="font-semibold text-[#111827] dark:text-white">
                                {perm.title}
                              </div>
                              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                                <code className="font-mono text-[#475569] dark:text-[#CBD5E1]">
                                  {perm.key}
                                </code>
                                {perm.detail ? ` · ${perm.detail}` : ""}
                              </div>
                            </td>

                            {ROLE_COLUMNS.map((col) => {
                              const checked = Boolean(
                                rolePermissions?.[col.key]?.[perm.key]
                              );
                              const cellId = `${col.key}:${perm.key}`;
                              const busy = togglingCell === cellId;
                              return (
                                <td
                                  key={col.key}
                                  className="py-3 px-4 text-center"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={isLoading || busy}
                                    aria-label={`${perm.key} for ${col.label}`}
                                    onChange={() =>
                                      void handleTogglePermission(
                                        col.key,
                                        perm.key
                                      )
                                    }
                                    className="h-4 w-4 accent-[#1A73E8] rounded cursor-pointer disabled:opacity-50"
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
