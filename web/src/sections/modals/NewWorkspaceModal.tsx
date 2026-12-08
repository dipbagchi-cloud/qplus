"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import { Check, Search, Users, X } from "lucide-react";
import Modal from "@/refresh-components/Modal";
import { useModal } from "@/refresh-components/contexts/ModalContext";
import {
  createWorkspace,
  searchWorkspaceUsers,
  WorkspaceMemberRole,
  WorkspaceUserSearchResult,
} from "@/lib/workspaces/svc";
import { toast } from "@/hooks/useToast";
import { cn } from "@opal/utils";

interface SelectedMember extends WorkspaceUserSearchResult {
  workspaceRole: WorkspaceMemberRole;
}

/**
 * Shared Workspace creation modal matching the New workspace flow:
 * Name, optional Description, live member search with checkbox selection &
 * per-member role pills, and persistent backend creation.
 */
export default function NewWorkspaceModal() {
  const modal = useModal();
  const router = useRouter();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    WorkspaceUserSearchResult[]
  >([]);
  const [searching, setSearching] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<SelectedMember[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!modal.isOpen) {
      setName("");
      setDescription("");
      setMemberQuery("");
      setSearchResults([]);
      setSelectedMembers([]);
      setSubmitting(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const users = await searchWorkspaceUsers(memberQuery);
        if (!cancelled) setSearchResults(users);
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [modal.isOpen, memberQuery]);

  const toggleMember = (candidate: WorkspaceUserSearchResult) => {
    setSelectedMembers((prev) => {
      const exists = prev.some((m) => m.id === candidate.id);
      if (exists) {
        return prev.filter((m) => m.id !== candidate.id);
      }
      return [...prev, { ...candidate, workspaceRole: "Collaborator" }];
    });
  };

  const updateMemberRole = (userId: string, role: WorkspaceMemberRole) => {
    setSelectedMembers((prev) =>
      prev.map((m) => (m.id === userId ? { ...m, workspaceRole: role } : m))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setSubmitting(true);
    try {
      const created = await createWorkspace({
        name: trimmed,
        description: description.trim() || null,
        members: selectedMembers.map((m) => ({
          user_id: m.id,
          role: m.workspaceRole,
        })),
      });
      modal.toggle(false);
      toast.success(`Workspace "${created.name}" created`);
      router.push(`/app/workspaces/${created.id}` as Route);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create workspace"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={modal.isOpen} onOpenChange={modal.toggle}>
      <Modal.Content width="sm">
        <form onSubmit={handleSubmit} className="w-full flex flex-col">
          <div className="px-6 pt-6 pb-2 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-12 bg-[#343CED]/10 text-[#343CED] dark:text-[#8B94FF]">
                <Users className="h-4 w-4" />
              </span>
              <h2 className="text-base font-semibold text-text-05">
                New workspace
              </h2>
            </div>
            <button
              type="button"
              onClick={() => modal.toggle(false)}
              aria-label="Close"
              className="rounded-full p-1 text-text-03 hover:bg-background-tint-02 hover:text-text-05 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="px-6 py-4 flex flex-col gap-4 w-full">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-text-05">
              <span>Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Engineering Ops"
                autoFocus
                className="w-full rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 px-3.5 py-2 text-sm font-normal text-text-05 placeholder:text-text-02 focus:outline-none focus:border-[#343CED]"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-text-05">
              <span>Description (optional)</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What the workspace is for"
                className="w-full rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-[#F3F4F6]/80 dark:bg-background-tint-01 px-3.5 py-2.5 text-sm font-normal text-text-05 placeholder:text-text-02 focus:outline-none focus:border-[#343CED] resize-none"
              />
            </label>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-text-05">
                Add members (optional)
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-03" />
                <input
                  type="text"
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="Search teammate by name or email..."
                  className="w-full rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 pl-8 pr-3 py-2 text-sm font-normal text-text-05 placeholder:text-text-02 focus:outline-none focus:border-[#343CED]"
                />
              </div>

              {searchResults.length > 0 && (
                <div className="max-h-36 overflow-y-auto rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 divide-y divide-[#E6E3DA]/60 dark:divide-border-01">
                  {searchResults.map((candidate) => {
                    const checked = selectedMembers.some(
                      (m) => m.id === candidate.id
                    );
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        onClick={() => toggleMember(candidate)}
                        className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-[#F5F3EC] dark:hover:bg-background-tint-02 transition-colors cursor-pointer"
                      >
                        <span
                          className={cn(
                            "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
                            checked
                              ? "border-[#343CED] bg-[#343CED] text-white"
                              : "border-border-01 bg-white dark:bg-background-neutral-00"
                          )}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span className="text-xs font-medium text-text-05 truncate">
                          {candidate.display_name}
                        </span>
                        <span className="text-xs text-text-03 truncate">
                          {candidate.email}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {searching && searchResults.length === 0 && (
                <p className="text-[11px] text-text-03 px-1">
                  Searching workspace directory...
                </p>
              )}

              {selectedMembers.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedMembers.map((member) => (
                    <div
                      key={member.id}
                      className="inline-flex items-center gap-2 rounded-full bg-[#EFECE3] dark:bg-background-tint-01 border border-[#E6E3DA] dark:border-border-01 pl-3 pr-2 py-1 text-xs"
                    >
                      <span className="font-medium text-text-05 truncate max-w-[160px]">
                        {member.display_name}
                      </span>
                      <select
                        value={member.workspaceRole}
                        onChange={(e) =>
                          updateMemberRole(
                            member.id,
                            e.target.value as WorkspaceMemberRole
                          )
                        }
                        aria-label={`Role for ${member.display_name}`}
                        className="rounded-08 border border-[#D8D4C9] dark:border-border-01 bg-white dark:bg-background-neutral-00 px-2 py-0.5 text-[11px] font-medium text-text-05 focus:outline-none cursor-pointer"
                      >
                        <option value="Collaborator">Collaborator</option>
                        <option value="Admin">Admin</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => toggleMember(member)}
                        aria-label={`Remove ${member.display_name}`}
                        className="rounded-full p-0.5 text-text-03 hover:text-text-05 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-text-03 pt-1">
                You will be the first Admin. Everything in a workspace is visible
                to all its members.
              </p>
            </div>
          </div>

          <div className="px-6 pb-6 pt-2 flex items-center justify-end gap-2.5 w-full">
            <button
              type="button"
              onClick={() => modal.toggle(false)}
              className="rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-white dark:bg-background-neutral-00 hover:bg-[#F5F3EC] dark:hover:bg-background-tint-02 px-4 py-2 text-xs font-semibold text-text-05 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || submitting}
              className="rounded-12 bg-gradient-to-r from-[#1D4ED8] via-[#6D28D9] to-[#DB2777] hover:opacity-95 text-white px-5 py-2 text-xs font-semibold shadow-sm transition-opacity cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create workspace"}
            </button>
          </div>
        </form>
      </Modal.Content>
    </Modal>
  );
}
