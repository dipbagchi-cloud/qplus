"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  GitBranch,
  History,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import {
  AgentWorkflowUpsertPayload,
  ScheduleFrequency,
  SchedulePreviewResponse,
  WorkflowGraph,
  WorkflowQuickTemplate,
  WorkflowRunSnapshot,
} from "@/lib/agents/workflowTypes";
import { useAgentCatalog } from "@/lib/agents/workflowHooks";
import {
  previewWorkflowSchedule,
  reviewWorkflowRun,
} from "@/lib/agents/workflowSvc";
import WorkflowCanvas, {
  validateWorkflowGraph,
} from "@/sections/agents/workflow/WorkflowCanvas";
import { DocumentSetSummary } from "@/lib/types";
import { toast } from "@/hooks/useToast";
import { cn } from "@opal/utils";

export type WorkflowSubTab = "task" | "schedule" | "new_docs" | "runs";

const TEMPLATE_VARIABLES = [
  "{{date}}",
  "{{yesterday}}",
  "{{day_of_week}}",
  "{{user_name}}",
];

const FREQUENCY_OPTIONS: { value: ScheduleFrequency; label: string }[] = [
  { value: "weekdays", label: "Weekdays" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "hourly", label: "Hourly" },
  { value: "interval", label: "Every N minutes" },
  { value: "custom", label: "Custom cron" },
];

const WEEKDAY_CHIPS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

const COMMON_TIMEZONES = [
  "Asia/Calcutta",
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

function getAllTimezones(): string[] {
  try {
    const intl = Intl as unknown as {
      supportedValuesOf?: (key: string) => string[];
    };
    if (typeof intl.supportedValuesOf === "function") {
      const list = intl.supportedValuesOf("timeZone");
      if (list.includes("Asia/Calcutta") === false) {
        return ["Asia/Calcutta", ...list];
      }
      return list;
    }
  } catch {
    // ignore
  }
  return COMMON_TIMEZONES;
}

export function buildDefaultStepsGraph(taskPrompt: string): WorkflowGraph {
  return {
    nodes: [
      {
        id: "start",
        type: "start",
        title: "Start",
        subtitle: "Trigger",
        x: 80,
        y: 145,
        config: {},
      },
      {
        id: "task_1",
        type: "agent_step",
        title: "Task",
        subtitle: "Agent step · starts here",
        x: 270,
        y: 115,
        config: { instructions: taskPrompt },
      },
      {
        id: "deliver_1",
        type: "notify",
        title: "Deliver",
        subtitle: "Notify",
        x: 560,
        y: 120,
        config: { message: "{{workflow_name}} finished" },
      },
    ],
    edges: [
      { id: "e1", source: "start", target: "task_1", sourceHandle: "out" },
      { id: "e2", source: "task_1", target: "deliver_1", sourceHandle: "then" },
    ],
  };
}

function formatRunFirePreview(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: tz || "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

function RunStatusPill({ status }: { status: string }) {
  switch (status) {
    case "succeeded":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 text-[11px] font-semibold">
          <CheckCircle2 className="h-3 w-3" />
          Succeeded
        </span>
      );
    case "awaiting_approval":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 text-[11px] font-semibold">
          <ShieldCheck className="h-3 w-3" />
          Review required
        </span>
      );
    case "running":
    case "queued":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#0969DA]/15 text-[#0969DA] dark:text-[#93C5FD] px-2.5 py-0.5 text-[11px] font-semibold">
          <Loader2 className="h-3 w-3 animate-spin" />
          {status === "queued" ? "Queued" : "Running"}
        </span>
      );
    case "rejected":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 text-slate-600 dark:text-slate-300 px-2.5 py-0.5 text-[11px] font-semibold">
          <XCircle className="h-3 w-3" />
          Rejected
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 px-2.5 py-0.5 text-[11px] font-semibold">
          <AlertCircle className="h-3 w-3" />
          Failed
        </span>
      );
  }
}

export default function AgentWorkflowStep({
  personaId,
  value,
  onChange,
  recentRuns,
  documentSets,
  subTab,
  onSubTabChange,
  onRunNow,
  isRunningNow,
  onRefreshRuns,
}: {
  personaId: number | null;
  value: AgentWorkflowUpsertPayload;
  onChange: (next: AgentWorkflowUpsertPayload) => void;
  recentRuns: WorkflowRunSnapshot[];
  documentSets: DocumentSetSummary[];
  subTab: WorkflowSubTab;
  onSubTabChange: (tab: WorkflowSubTab) => void;
  onRunNow: () => void;
  isRunningNow: boolean;
  onRefreshRuns: () => void;
}) {
  const { catalog } = useAgentCatalog();
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [schedulePreview, setSchedulePreview] =
    useState<SchedulePreviewResponse | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [expandedRunIds, setExpandedRunIds] = useState<Set<string>>(new Set());
  const [reviseNotes, setReviseNotes] = useState<Record<string, string>>({});
  const [reviewingRunId, setReviewingRunId] = useState<string | null>(null);
  const taskTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const timezones = useMemo(() => getAllTimezones(), []);

  useEffect(() => {
    let active = true;
    previewWorkflowSchedule({
      schedule_frequency: value.schedule_frequency,
      schedule_hour: value.schedule_hour,
      schedule_minute: value.schedule_minute,
      schedule_weekdays: value.schedule_weekdays,
      schedule_day_of_month: value.schedule_day_of_month,
      schedule_interval_minutes: value.schedule_interval_minutes,
      schedule_cron: value.schedule_cron,
      schedule_timezone: value.schedule_timezone,
    })
      .then((res) => {
        if (!active) return;
        setSchedulePreview(res);
        setScheduleError(null);
      })
      .catch((err) => {
        if (!active) return;
        setScheduleError(
          err instanceof Error ? err.message : "Invalid schedule"
        );
      });
    return () => {
      active = false;
    };
  }, [
    value.schedule_frequency,
    value.schedule_hour,
    value.schedule_minute,
    value.schedule_weekdays,
    value.schedule_day_of_month,
    value.schedule_interval_minutes,
    value.schedule_cron,
    value.schedule_timezone,
  ]);

  const activeGraph: WorkflowGraph = useMemo(
    () =>
      value.steps_json && value.steps_json.nodes?.length > 0
        ? value.steps_json
        : buildDefaultStepsGraph(value.task_prompt),
    [value.steps_json, value.task_prompt]
  );

  const stepsValidation = useMemo(
    () => validateWorkflowGraph(activeGraph),
    [activeGraph]
  );

  const awaitingApprovalCount = useMemo(
    () => recentRuns.filter((r) => r.status === "awaiting_approval").length,
    [recentRuns]
  );

  const insertVariable = (token: string) => {
    const el = taskTextareaRef.current;
    if (!el) {
      onChange({
        ...value,
        task_prompt: `${value.task_prompt}${value.task_prompt ? " " : ""}${token}`,
      });
      return;
    }
    const start = el.selectionStart ?? value.task_prompt.length;
    const end = el.selectionEnd ?? value.task_prompt.length;
    const next =
      value.task_prompt.slice(0, start) +
      token +
      value.task_prompt.slice(end);
    onChange({ ...value, task_prompt: next });
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    }, 0);
  };

  const applyQuickTemplate = (tpl: WorkflowQuickTemplate) => {
    onChange({
      ...value,
      mode: tpl.mode,
      task_prompt: tpl.task_prompt,
      review_before_acting: tpl.review_before_acting,
      steps_json: tpl.steps_json,
    });
    setTemplateMenuOpen(false);
    toast.success(`Applied "${tpl.name}" workflow template`);
  };

  const switchToCustomSteps = () => {
    onChange({
      ...value,
      mode: "steps",
      steps_json:
        value.steps_json && value.steps_json.nodes?.length > 0
          ? value.steps_json
          : buildDefaultStepsGraph(value.task_prompt),
    });
  };

  const handleReviewDecision = async (
    runId: string,
    decision: "accept" | "revise" | "reject"
  ) => {
    setReviewingRunId(runId);
    try {
      await reviewWorkflowRun(runId, decision, reviseNotes[runId]);
      toast.success(
        decision === "accept"
          ? "Draft approved and executed"
          : decision === "revise"
            ? "Revision generated"
            : "Run rejected"
      );
      onRefreshRuns();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit review"
      );
    } finally {
      setReviewingRunId(null);
    }
  };

  const canRunNow =
    value.mode === "steps"
      ? stepsValidation.totalProblems === 0
      : value.task_prompt.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Horizontal Pill Sub-Tabs (Images 4 & 5) */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-12 border border-border-01 bg-background-tint-01 p-1 self-start">
        <button
          type="button"
          onClick={() => onSubTabChange("task")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-08 px-3 py-1.5 text-xs font-medium transition-all",
            subTab === "task"
              ? "bg-background-neutral-00 text-text-05 shadow-2xs"
              : "text-text-03 hover:text-text-05"
          )}
        >
          <GitBranch className="h-3.5 w-3.5" />
          <span>{value.mode === "steps" ? "Steps" : "Task"}</span>
        </button>

        <button
          type="button"
          onClick={() => onSubTabChange("schedule")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-08 px-3 py-1.5 text-xs font-medium transition-all",
            subTab === "schedule"
              ? "bg-background-neutral-00 text-text-05 shadow-2xs"
              : "text-text-03 hover:text-text-05"
          )}
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>Schedule</span>
          {value.schedule_enabled && (
            <span className="rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-semibold">
              On
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSubTabChange("new_docs")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-08 px-3 py-1.5 text-xs font-medium transition-all",
            subTab === "new_docs"
              ? "bg-background-neutral-00 text-text-05 shadow-2xs"
              : "text-text-03 hover:text-text-05"
          )}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>New documents</span>
          {value.trigger_on_new_docs && (
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSubTabChange("runs")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-08 px-3 py-1.5 text-xs font-medium transition-all",
            subTab === "runs"
              ? "bg-background-neutral-00 text-text-05 shadow-2xs"
              : "text-text-03 hover:text-text-05"
          )}
        >
          <History className="h-3.5 w-3.5" />
          <span>Recent runs</span>
          {awaitingApprovalCount > 0 && (
            <span className="rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-semibold">
              {awaitingApprovalCount}
            </span>
          )}
        </button>
      </div>

      {/* Sub-Tab 1: Task / Custom Steps */}
      {subTab === "task" && (
        <div className="rounded-16 border border-border-01 bg-background-neutral-00 p-4 flex flex-col gap-3.5 shadow-2xs">
          <div className="flex flex-col gap-2">
            <p className="text-xs text-text-03 leading-relaxed">
              {value.mode === "steps" ? (
                "Build the flow: add steps from the palette, drag between dots to connect them, and click a step to configure it."
              ) : (
                <>
                  What should this agent do each run? It uses the agent&apos;s
                  knowledge and actions. Variables:{" "}
                  {TEMPLATE_VARIABLES.map((tok, i) => (
                    <React.Fragment key={tok}>
                      <button
                        type="button"
                        onClick={() => insertVariable(tok)}
                        className="font-mono text-[11px] text-[#0969DA] hover:underline mx-0.5"
                      >
                        {tok}
                      </button>
                      {i < TEMPLATE_VARIABLES.length - 1 ? ", " : "."}
                    </React.Fragment>
                  ))}
                </>
              )}
            </p>

            {/* Toolbar: Start from a template | Use custom steps / Back to simple | Run now */}
            <div className="relative flex flex-wrap items-center gap-3 pt-0.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setTemplateMenuOpen((v) => !v)}
                  className="text-xs font-medium text-text-04 hover:text-text-05 transition-colors"
                >
                  Start from a template
                </button>
                {templateMenuOpen && (
                  <div className="absolute left-0 top-7 z-30 w-80 rounded-12 border border-border-01 bg-background-neutral-00 shadow-lg p-1.5 flex flex-col gap-1">
                    {(catalog?.quick_templates ?? []).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyQuickTemplate(tpl)}
                        className="rounded-08 px-3 py-2 text-left hover:bg-background-tint-01 transition-colors"
                      >
                        <div className="text-xs font-semibold text-text-05">
                          {tpl.name}
                        </div>
                        <div className="text-[11px] text-text-03 leading-snug">
                          {tpl.description}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {value.mode === "simple" ? (
                <button
                  type="button"
                  onClick={switchToCustomSteps}
                  className="text-xs font-medium text-text-04 hover:text-text-05 transition-colors"
                >
                  Use custom steps
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onChange({ ...value, mode: "simple" })}
                  className="text-xs font-medium text-text-04 hover:text-text-05 transition-colors"
                >
                  Back to a simple task
                </button>
              )}

              <button
                type="button"
                disabled={!canRunNow || isRunningNow}
                onClick={onRunNow}
                title={
                  personaId == null
                    ? "Saves the agent and runs this workflow immediately"
                    : "Run this workflow now"
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-08 px-3 py-1.5 text-xs font-semibold transition-all",
                  canRunNow && !isRunningNow
                    ? "bg-[#0969DA] hover:bg-[#0550AE] text-white shadow-2xs"
                    : "bg-background-tint-02 text-text-02 cursor-not-allowed"
                )}
              >
                {isRunningNow ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>{isRunningNow ? "Starting..." : "Run now"}</span>
              </button>

              {value.mode === "steps" && (
                <span
                  className={cn(
                    "text-xs font-medium",
                    stepsValidation.totalProblems > 0
                      ? "text-[#DC2626]"
                      : "text-emerald-600"
                  )}
                >
                  {stepsValidation.totalProblems > 0
                    ? `${stepsValidation.totalProblems} problem${stepsValidation.totalProblems > 1 ? "s" : ""} to fix on the steps`
                    : "All steps configured"}
                </span>
              )}
            </div>
          </div>

          {value.mode === "simple" ? (
            <>
              <textarea
                ref={taskTextareaRef}
                rows={4}
                value={value.task_prompt}
                onChange={(e) =>
                  onChange({ ...value, task_prompt: e.target.value })
                }
                placeholder="e.g. Summarise my unread email from {{yesterday}} and list anything that needs a reply."
                className="w-full rounded-12 border border-border-01 bg-background-neutral-00 px-3.5 py-3 text-sm text-text-05 placeholder:text-text-02 outline-none focus:border-[#0969DA] transition-colors resize-y"
              />

              {/* Review before acting card (Image 3) */}
              <div className="rounded-12 border border-border-01 bg-background-tint-01/50 px-4 py-3 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-semibold text-text-05">
                    Review before acting
                  </span>
                  <span className="text-xs text-text-03 leading-relaxed">
                    The agent drafts first using read-only actions, then waits
                    for you to Accept, Revise (with instructions) or Reject — in
                    the run&apos;s chat — before it sends, posts or changes
                    anything.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={value.review_before_acting}
                  aria-label="Review before acting"
                  onClick={() =>
                    onChange({
                      ...value,
                      review_before_acting: !value.review_before_acting,
                    })
                  }
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
                    value.review_before_acting
                      ? "bg-[#0969DA]"
                      : "bg-slate-300 dark:bg-slate-700"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
                      value.review_before_acting
                        ? "translate-x-5"
                        : "translate-x-0"
                    )}
                  />
                </button>
              </div>
            </>
          ) : (
            <WorkflowCanvas
              graph={activeGraph}
              onChange={(nextGraph) =>
                onChange({ ...value, steps_json: nextGraph })
              }
            />
          )}
        </div>
      )}

      {/* Sub-Tab 2: Schedule (Image 4) */}
      {subTab === "schedule" && (
        <div className="rounded-16 border border-border-01 bg-background-neutral-00 p-4 flex flex-col gap-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-text-05">
                Run on a schedule
              </span>
              <span className="text-xs text-text-03">
                Run automatically. Results arrive in Chats and as a
                notification.
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={value.schedule_enabled}
              aria-label="Run on a schedule"
              onClick={() =>
                onChange({
                  ...value,
                  schedule_enabled: !value.schedule_enabled,
                })
              }
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
                value.schedule_enabled
                  ? "bg-[#0969DA]"
                  : "bg-slate-300 dark:bg-slate-700"
              )}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
                  value.schedule_enabled ? "translate-x-5" : "translate-x-0"
                )}
              />
            </button>
          </div>

          <div
            className={cn(
              "flex flex-col gap-2.5 transition-opacity",
              !value.schedule_enabled && "opacity-55"
            )}
          >
            {/* Frequency Dropdown */}
            <select
              value={value.schedule_frequency}
              onChange={(e) =>
                onChange({
                  ...value,
                  schedule_frequency: e.target.value as ScheduleFrequency,
                })
              }
              className="w-full rounded-12 border border-border-01 bg-background-neutral-00 px-3.5 py-2.5 text-sm text-text-05 outline-none focus:border-[#0969DA]"
            >
              {FREQUENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {/* Weekly Day Pills */}
            {value.schedule_frequency === "weekly" && (
              <div className="flex flex-wrap gap-1.5 py-0.5">
                {WEEKDAY_CHIPS.map((d) => {
                  const selected = value.schedule_weekdays.includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => {
                        const next = selected
                          ? value.schedule_weekdays.filter(
                              (x) => x !== d.value
                            )
                          : [...value.schedule_weekdays, d.value];
                        onChange({
                          ...value,
                          schedule_weekdays: next.length > 0 ? next : [d.value],
                        });
                      }}
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-medium border transition-colors",
                        selected
                          ? "bg-[#0969DA] text-white border-[#0969DA]"
                          : "bg-background-neutral-00 text-text-04 border-border-01"
                      )}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Monthly Day of Month */}
            {value.schedule_frequency === "monthly" && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-text-03">Day of month:</span>
                <select
                  value={value.schedule_day_of_month ?? 1}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      schedule_day_of_month: Number(e.target.value),
                    })
                  }
                  className="rounded-12 border border-border-01 bg-background-neutral-00 px-3 py-2 text-sm text-text-05 outline-none focus:border-[#0969DA]"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((dom) => (
                    <option key={dom} value={dom}>
                      Day {dom}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Interval Minutes */}
            {value.schedule_frequency === "interval" && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-text-03">Every</span>
                <input
                  type="number"
                  min={5}
                  max={1440}
                  value={value.schedule_interval_minutes ?? 30}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      schedule_interval_minutes: Math.max(
                        1,
                        Number(e.target.value) || 30
                      ),
                    })
                  }
                  className="w-24 rounded-12 border border-border-01 bg-background-neutral-00 px-3 py-2 text-sm text-text-05 outline-none focus:border-[#0969DA]"
                />
                <span className="text-xs text-text-03">minutes</span>
              </div>
            )}

            {/* Custom Cron */}
            {value.schedule_frequency === "custom" && (
              <input
                type="text"
                value={value.schedule_cron ?? "0 8 * * 1-5"}
                onChange={(e) =>
                  onChange({ ...value, schedule_cron: e.target.value })
                }
                placeholder="0 8 * * 1-5"
                className="w-full rounded-12 border border-border-01 bg-background-neutral-00 px-3.5 py-2.5 text-sm font-mono text-text-05 outline-none focus:border-[#0969DA]"
              />
            )}

            {/* Hour & Minute Selectors (Image 4) */}
            {value.schedule_frequency !== "interval" &&
              value.schedule_frequency !== "custom" && (
                <>
                  {value.schedule_frequency !== "hourly" && (
                    <select
                      value={value.schedule_hour}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          schedule_hour: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-12 border border-border-01 bg-background-neutral-00 px-3.5 py-2.5 text-sm text-text-05 outline-none focus:border-[#0969DA]"
                    >
                      {Array.from({ length: 24 }, (_, h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, "0")}:00
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    value={value.schedule_minute}
                    onChange={(e) =>
                      onChange({
                        ...value,
                        schedule_minute: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-12 border border-border-01 bg-background-neutral-00 px-3.5 py-2.5 text-sm text-text-05 outline-none focus:border-[#0969DA]"
                  >
                    {[0, 5, 10, 15, 20, 30, 40, 45, 50, 55].map((m) => (
                      <option key={m} value={m}>
                        :{String(m).padStart(2, "0")}
                      </option>
                    ))}
                  </select>
                </>
              )}

            {/* Clearable Timezone Input (Image 4) */}
            <div className="relative">
              <input
                list="onyx-workflow-timezones"
                value={value.schedule_timezone}
                onChange={(e) =>
                  onChange({ ...value, schedule_timezone: e.target.value })
                }
                placeholder="Select timezone (e.g. Asia/Calcutta)"
                className="w-full rounded-12 border border-border-01 bg-background-neutral-00 px-3.5 py-2.5 pr-9 text-sm text-text-05 outline-none focus:border-[#0969DA]"
              />
              <datalist id="onyx-workflow-timezones">
                {timezones.map((tz) => (
                  <option key={tz} value={tz} />
                ))}
              </datalist>
              {value.schedule_timezone && (
                <button
                  type="button"
                  title="Reset timezone to UTC"
                  onClick={() =>
                    onChange({ ...value, schedule_timezone: "UTC" })
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-03 hover:text-text-05"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {scheduleError && (
              <p className="text-xs text-red-600">{scheduleError}</p>
            )}

            {/* Live Schedule Summary Preview Card (Image 4) */}
            {schedulePreview && (
              <div className="rounded-12 border border-border-01 bg-background-tint-01/60 px-4 py-3 flex items-start gap-3">
                <Calendar className="h-4 w-4 text-text-03 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-sm font-medium text-text-05">
                    {schedulePreview.human_readable}
                  </span>
                  <span className="text-xs text-text-03 leading-relaxed">
                    Next:{" "}
                    {schedulePreview.next_runs
                      .map((iso) =>
                        formatRunFirePreview(iso, value.schedule_timezone)
                      )
                      .join(" · ")}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 3: New documents */}
      {subTab === "new_docs" && (
        <div className="rounded-16 border border-border-01 bg-background-neutral-00 p-4 flex flex-col gap-4 shadow-2xs">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-text-05">
                Trigger on new documents
              </span>
              <span className="text-xs text-text-03">
                Automatically run this workflow whenever newly indexed or
                updated documents appear in the selected knowledge sets. Use{" "}
                <code className="font-mono text-[11px] text-[#0969DA]">
                  {"{{new_documents}}"}
                </code>{" "}
                in your task instructions.
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={value.trigger_on_new_docs}
              aria-label="Trigger on new documents"
              onClick={() =>
                onChange({
                  ...value,
                  trigger_on_new_docs: !value.trigger_on_new_docs,
                })
              }
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
                value.trigger_on_new_docs
                  ? "bg-[#0969DA]"
                  : "bg-slate-300 dark:bg-slate-700"
              )}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
                  value.trigger_on_new_docs ? "translate-x-5" : "translate-x-0"
                )}
              />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-text-04">
              Watch specific document sets (leave empty to watch the agent&apos;s
              attached knowledge)
            </span>
            {documentSets.length === 0 ? (
              <p className="text-xs text-text-03">
                No document sets available yet. All newly indexed documents
                accessible to this agent will be watched.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {documentSets.map((ds) => {
                  const selectedIds =
                    value.new_docs_config?.document_set_ids ?? [];
                  const active = selectedIds.includes(ds.id);
                  return (
                    <button
                      key={ds.id}
                      type="button"
                      onClick={() => {
                        const nextIds = active
                          ? selectedIds.filter((id) => id !== ds.id)
                          : [...selectedIds, ds.id];
                        onChange({
                          ...value,
                          new_docs_config: {
                            ...value.new_docs_config,
                            document_set_ids: nextIds,
                          },
                        });
                      }}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-xs font-medium border transition-colors",
                        active
                          ? "bg-[#0969DA] text-white border-[#0969DA]"
                          : "bg-background-neutral-00 text-text-04 border-border-01 hover:bg-background-tint-01"
                      )}
                    >
                      {ds.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 4: Recent runs */}
      {subTab === "runs" && (
        <div className="rounded-16 border border-border-01 bg-background-neutral-00 p-4 flex flex-col gap-3 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-text-05">
                Recent workflow runs
              </h4>
              <p className="text-xs text-text-03">
                Manual, scheduled, and event-triggered runs arrive in Chats and
                Notifications.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {personaId != null && (
                <button
                  type="button"
                  onClick={onRefreshRuns}
                  className="inline-flex items-center gap-1 rounded-08 border border-border-01 px-2.5 py-1.5 text-xs font-medium text-text-04 hover:bg-background-tint-01"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
              )}
              <button
                type="button"
                disabled={!canRunNow || isRunningNow}
                onClick={onRunNow}
                className="inline-flex items-center gap-1 rounded-08 bg-[#0969DA] hover:bg-[#0550AE] text-white px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Run now
              </button>
            </div>
          </div>

          {recentRuns.length === 0 ? (
            <div className="rounded-12 border border-dashed border-border-01 py-8 text-center text-xs text-text-03">
              No runs yet. Click <strong>Run now</strong> or enable a schedule
              to run automatically.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {recentRuns.map((run) => {
                const isExpanded = expandedRunIds.has(run.id);
                const isReviewing = reviewingRunId === run.id;
                return (
                  <div
                    key={run.id}
                    className="rounded-12 border border-border-01 bg-background-tint-01/40 p-3 flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <RunStatusPill status={run.status} />
                        <span className="rounded-full border border-border-01 bg-background-neutral-00 px-2 py-0.5 text-[11px] font-medium text-text-03 capitalize">
                          {run.trigger_source.replace("_", " ")}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-text-03">
                          <Clock className="h-3 w-3" />
                          {new Date(run.started_at).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {run.chat_session_id && (
                          <Link
                            href={`/app?chatId=${run.chat_session_id}` as Route}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0969DA] hover:underline"
                          >
                            Open in Chats
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                        {run.step_trace.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRunIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(run.id)) next.delete(run.id);
                                else next.add(run.id);
                                return next;
                              })
                            }
                            className="inline-flex items-center gap-0.5 text-xs font-medium text-text-03 hover:text-text-05"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                            Trace ({run.step_trace.length})
                          </button>
                        )}
                      </div>
                    </div>

                    {(run.summary || run.error_message) && (
                      <p className="text-xs text-text-04 leading-relaxed">
                        {run.error_message ? (
                          <span className="text-red-600 dark:text-red-400">
                            {run.error_message}
                          </span>
                        ) : (
                          run.summary
                        )}
                      </p>
                    )}

                    {/* Review before acting inline controls */}
                    {run.status === "awaiting_approval" && (
                      <div className="rounded-12 border border-amber-300/70 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30 p-3 flex flex-col gap-2.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                          <Sparkles className="h-3.5 w-3.5" />
                          Draft ready for your review
                        </div>
                        {run.draft_output && (
                          <div className="max-h-44 overflow-y-auto rounded-08 border border-amber-200/80 dark:border-amber-900 bg-background-neutral-00 p-2.5 text-xs text-text-04 whitespace-pre-wrap">
                            {run.draft_output}
                          </div>
                        )}
                        <input
                          type="text"
                          value={reviseNotes[run.id] ?? ""}
                          onChange={(e) =>
                            setReviseNotes((prev) => ({
                              ...prev,
                              [run.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional revision instructions..."
                          className="w-full rounded-08 border border-border-01 bg-background-neutral-00 px-2.5 py-1.5 text-xs text-text-05 outline-none focus:border-[#0969DA]"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isReviewing}
                            onClick={() =>
                              handleReviewDecision(run.id, "accept")
                            }
                            className="rounded-08 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                          >
                            Accept & Execute
                          </button>
                          <button
                            type="button"
                            disabled={isReviewing}
                            onClick={() =>
                              handleReviewDecision(run.id, "revise")
                            }
                            className="rounded-08 border border-border-01 bg-background-neutral-00 hover:bg-background-tint-01 text-text-05 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                          >
                            Revise
                          </button>
                          <button
                            type="button"
                            disabled={isReviewing}
                            onClick={() =>
                              handleReviewDecision(run.id, "reject")
                            }
                            className="rounded-08 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Step Trace */}
                    {isExpanded && run.step_trace.length > 0 && (
                      <div className="border-t border-border-01/60 pt-2 flex flex-col gap-1.5">
                        {run.step_trace.map((st, idx) => (
                          <div
                            key={`${st.node_id}-${idx}`}
                            className="rounded-08 bg-background-neutral-00 border border-border-01 px-2.5 py-1.5 text-[11px]"
                          >
                            <div className="flex items-center justify-between font-semibold text-text-04">
                              <span>
                                {idx + 1}. {st.title} ({st.type})
                              </span>
                              <span className="capitalize text-text-03">
                                {st.status}
                              </span>
                            </div>
                            {st.output && (
                              <p className="mt-1 text-text-03 line-clamp-3 whitespace-pre-wrap">
                                {st.output}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
