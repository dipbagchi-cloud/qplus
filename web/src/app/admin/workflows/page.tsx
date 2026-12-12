"use client";

import React from "react";
import Link from "next/link";
import { SvgClock, SvgOnyxOctagon, SvgPlus } from "@opal/icons";
import ScheduledTasksListPage from "@/sections/scheduledTasks/ScheduledTasksPage";

/**
 * Admin Workflows hub combining scheduled automation runs with quick links to
 * Agent builders and MCP / OpenAPI actions.
 */
export default function AdminWorkflowsPage() {
  return (
    <div className="flex flex-col gap-3">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 pt-2">
        <div className="rounded-20 border border-[#E6E3DA] dark:border-border-01 bg-[#FAF9F6]/90 dark:bg-background-neutral-00/80 backdrop-blur-md p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-12 bg-[#6D28D9]/10 text-[#6D28D9] dark:text-[#A78BFA]">
              <SvgClock size={18} />
            </span>
            <div className="flex flex-col gap-0.5">
              <h2 className="text-sm font-semibold text-text-05">
                Workflows &amp; Scheduled Automations
              </h2>
              <p className="text-xs text-text-03">
                Orchestrate recurring AI runs, cron automations, and connected
                tool workflows across your workspace.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/agents"
              className="inline-flex items-center gap-1.5 rounded-full border border-border-01 bg-background-neutral-00 hover:bg-background-tint-02 px-3.5 py-1.5 text-xs font-semibold text-text-04 transition-colors"
            >
              <SvgOnyxOctagon size={13} />
              <span>Manage Agents</span>
            </Link>
            <Link
              href="/craft/v1/tasks/new"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#343CED] hover:bg-[#272EB8] text-white px-3.5 py-1.5 text-xs font-semibold transition-colors"
            >
              <SvgPlus size={13} />
              <span>New Workflow</span>
            </Link>
          </div>
        </div>
      </div>

      <ScheduledTasksListPage />
    </div>
  );
}
