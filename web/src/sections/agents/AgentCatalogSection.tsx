"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import {
  ArrowRight,
  Bot,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  GitBranch,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useAgentCatalog } from "@/lib/agents/workflowHooks";
import { CatalogTemplate } from "@/lib/agents/workflowTypes";
import { CatalogToolBadge } from "@/sections/agents/AgentCatalogIcons";
import { cn } from "@opal/utils";

const DEPARTMENT_GRADIENTS: Record<string, string> = {
  Engineering:
    "from-[#EEF2FF] via-[#F7F8FF] to-white dark:from-[#1E244D]/65 dark:via-[#141729] dark:to-background-neutral-00",
  Leadership:
    "from-[#E6F7F4] via-[#F3FBF9] to-white dark:from-[#123834]/65 dark:via-[#102221] dark:to-background-neutral-00",
  Finance:
    "from-[#ECFDF5] via-[#F6FEF9] to-white dark:from-[#123B2B]/65 dark:via-[#10211B] dark:to-background-neutral-00",
  SAP: "from-[#EFF6FF] via-[#F6FAFF] to-white dark:from-[#172B4D]/65 dark:via-[#111A2B] dark:to-background-neutral-00",
  "IT & Operations":
    "from-[#F1F5F9] via-[#F8FAFC] to-white dark:from-[#1E293B]/65 dark:via-[#131A24] dark:to-background-neutral-00",
  HR: "from-[#FFFBEB] via-[#FEFDF5] to-white dark:from-[#3D2B10]/60 dark:via-[#211A10] dark:to-background-neutral-00",
  Productivity:
    "from-[#F5F3FF] via-[#FAF9FF] to-white dark:from-[#2B1E4A]/65 dark:via-[#1A142B] dark:to-background-neutral-00",
  Sales:
    "from-[#F0F9FF] via-[#F7FCFF] to-white dark:from-[#123147]/65 dark:via-[#101D29] dark:to-background-neutral-00",
  Legal:
    "from-[#FEF3C7]/60 via-[#FFFBEB] to-white dark:from-[#3B2810]/60 dark:via-[#21180E] dark:to-background-neutral-00",
  Marketing:
    "from-[#FDF2F8] via-[#FEF8FB] to-white dark:from-[#421830]/60 dark:via-[#24121D] dark:to-background-neutral-00",
};

const DEPARTMENT_TAG_COLORS: Record<string, string> = {
  Engineering: "text-[#4338CA] dark:text-[#A5B4FC]",
  Leadership: "text-[#0F766E] dark:text-[#5EEAD4]",
  Finance: "text-[#047857] dark:text-[#6EE7B7]",
  SAP: "text-[#1D4ED8] dark:text-[#93C5FD]",
  "IT & Operations": "text-[#334155] dark:text-[#CBD5E1]",
  HR: "text-[#B45309] dark:text-[#FCD34D]",
  Productivity: "text-[#6D28D9] dark:text-[#C4B5FD]",
  Sales: "text-[#0369A1] dark:text-[#7DD3FC]",
  Legal: "text-[#92400E] dark:text-[#FBBF24]",
  Marketing: "text-[#BE185D] dark:text-[#F9A8D4]",
};

function formatScheduleTag(tpl: CatalogTemplate): string | null {
  if (!tpl.default_schedule?.enabled) return null;
  const hh = String(tpl.default_schedule.hour ?? 8).padStart(2, "0");
  const mm = String(tpl.default_schedule.minute ?? 0).padStart(2, "0");
  const freq = tpl.default_schedule.frequency;
  if (freq === "weekdays") return `Weekdays ${hh}:${mm}`;
  if (freq === "daily") return `Daily ${hh}:${mm}`;
  if (freq === "weekly") return `Weekly ${hh}:${mm}`;
  if (freq === "monthly") return `Monthly ${hh}:${mm}`;
  return `Scheduled`;
}

export default function AgentCatalogSection({
  searchQuery = "",
}: {
  searchQuery?: string;
}) {
  const router = useRouter();
  const { catalog, isLoading } = useAgentCatalog();
  const [expanded, setExpanded] = useState(false);
  const [selectedIndustry, setSelectedIndustry] = useState<string>("All industries");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("All");
  const [selectedTool, setSelectedTool] = useState<string | null>(null);

  const departmentCounts = useMemo(() => {
    const map = new Map<string, number>();
    if (!catalog) return map;
    for (const tpl of catalog.templates) {
      if (
        selectedIndustry !== "All industries" &&
        !tpl.industries.includes(selectedIndustry)
      ) {
        continue;
      }
      map.set(tpl.department, (map.get(tpl.department) ?? 0) + 1);
    }
    return map;
  }, [catalog, selectedIndustry]);

  const filteredTemplates = useMemo(() => {
    if (!catalog) return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.templates.filter((tpl) => {
      if (
        selectedIndustry !== "All industries" &&
        !tpl.industries.includes(selectedIndustry)
      ) {
        return false;
      }
      if (
        selectedDepartment !== "All" &&
        tpl.department !== selectedDepartment
      ) {
        return false;
      }
      if (selectedTool && !tpl.works_with.includes(selectedTool)) {
        return false;
      }
      if (
        q &&
        !tpl.name.toLowerCase().includes(q) &&
        !tpl.description.toLowerCase().includes(q) &&
        !tpl.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [catalog, selectedIndustry, selectedDepartment, selectedTool, searchQuery]);

  const totalCount = catalog?.total ?? 71;

  const handlePickTemplate = (tpl: CatalogTemplate) => {
    router.push(`/app/agents/create?template=${encodeURIComponent(tpl.id)}` as Route);
  };

  return (
    <section
      aria-label="Agent catalog"
      className="rounded-20 border border-border-01 bg-background-neutral-00 shadow-xs overflow-hidden transition-all"
    >
      {/* Top Banner Header (Image 1 & Image 2) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 cursor-pointer hover:bg-background-tint-01/60 transition-colors"
      >
        <div className="flex items-start sm:items-center gap-3.5">
          {/* Purple Rounded-Square Bot + Sparkle Icon */}
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-12 bg-gradient-to-br from-[#6366F1] via-[#5B52F0] to-[#7C3AED] text-white shadow-sm">
            <Bot className="h-5 w-5" />
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#FEF08A] text-[#CA8A04] shadow-xs">
              <Sparkles className="h-2.5 w-2.5 fill-current" />
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-text-05 tracking-tight">
                Agent catalog
              </h2>
              <span className="inline-flex items-center justify-center rounded-full border border-border-01 bg-background-tint-01 px-2 py-0.5 text-[11px] font-semibold text-text-04 tabular-nums">
                {totalCount}
              </span>
            </div>
            <p className="text-[13px] text-text-03 leading-snug">
              Ready-made agents with their actions, workflow and schedule set up.
              Pick one, add your knowledge, review it and save it as your own.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 rounded-full border border-border-01 bg-background-neutral-00 hover:bg-background-tint-01 px-3 py-1.5 text-xs font-medium text-text-04 transition-colors"
        >
          <span>See all {totalCount}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-text-03" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-text-03" />
          )}
        </button>
      </div>

      {/* Expanded Catalog Browser (Image 2) */}
      {expanded && (
        <div className="border-t border-border-01 px-5 pb-5 pt-4 flex flex-col gap-4 bg-background-neutral-00">
          {isLoading && !catalog ? (
            <div className="py-10 text-center text-sm text-text-03">
              Loading 71 ready-made agent templates...
            </div>
          ) : (
            <>
              {/* YOUR INDUSTRY filter box */}
              <div className="rounded-16 border border-border-01 bg-background-tint-01/40 p-3.5 flex flex-col gap-2.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-03">
                  Your Industry
                </span>
                <div className="flex flex-wrap gap-2">
                  {["All industries", ...(catalog?.industries ?? [])].map(
                    (ind) => {
                      const active = selectedIndustry === ind;
                      return (
                        <button
                          key={ind}
                          type="button"
                          onClick={() => setSelectedIndustry(ind)}
                          className={cn(
                            "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all border",
                            active
                              ? "bg-[#0969DA] text-white border-[#0969DA] shadow-2xs"
                              : "bg-background-neutral-00 text-text-04 border-border-01 hover:border-text-03/50"
                          )}
                        >
                          {ind}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Department filter pills with colored dots & counts */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDepartment("All")}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all border",
                    selectedDepartment === "All"
                      ? "bg-[#111827] text-white border-[#111827] dark:bg-white dark:text-[#111827] dark:border-white"
                      : "bg-background-neutral-00 text-text-04 border-border-01 hover:bg-background-tint-01"
                  )}
                >
                  All
                </button>
                {(catalog?.departments ?? []).map((dept) => {
                  const count = departmentCounts.get(dept.id) ?? dept.count;
                  const active = selectedDepartment === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() =>
                        setSelectedDepartment(active ? "All" : dept.id)
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all border",
                        active
                          ? "bg-[#111827] text-white border-[#111827] dark:bg-white dark:text-[#111827]"
                          : "bg-background-neutral-00 text-text-04 border-border-01 hover:bg-background-tint-01"
                      )}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: dept.dot }}
                      />
                      <span>{dept.label}</span>
                      <span
                        className={cn(
                          "tabular-nums text-[11px]",
                          active ? "opacity-80" : "text-text-03"
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Works with connector strip */}
              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <span className="text-xs font-medium text-text-03 mr-1">
                  Works with
                </span>
                {(catalog?.works_with ?? []).map((tool) => (
                  <CatalogToolBadge
                    key={tool.id}
                    toolId={tool.id}
                    size="md"
                    selected={selectedTool === tool.id}
                    onClick={() =>
                      setSelectedTool((prev) =>
                        prev === tool.id ? null : tool.id
                      )
                    }
                  />
                ))}
                {(selectedTool ||
                  selectedDepartment !== "All" ||
                  selectedIndustry !== "All industries") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIndustry("All industries");
                      setSelectedDepartment("All");
                      setSelectedTool(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-border-01 px-2.5 py-1 text-[11px] font-medium text-text-03 hover:text-text-05 hover:bg-background-tint-01 transition-colors ml-1"
                  >
                    <X className="h-3 w-3" />
                    Reset filters
                  </button>
                )}
              </div>

              {/* 2-Column Catalog Template Cards */}
              {filteredTemplates.length === 0 ? (
                <div className="rounded-16 border border-dashed border-border-01 py-10 text-center text-sm text-text-03">
                  No catalog templates match the selected filters.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                  {filteredTemplates.map((tpl) => {
                    const grad =
                      DEPARTMENT_GRADIENTS[tpl.department] ??
                      DEPARTMENT_GRADIENTS.Engineering;
                    const tagColor =
                      DEPARTMENT_TAG_COLORS[tpl.department] ??
                      "text-[#4338CA]";
                    const scheduleTag = formatScheduleTag(tpl);
                    const visibleTools = tpl.works_with.slice(0, 3);
                    const overflowCount = Math.max(
                      0,
                      tpl.works_with.length - visibleTools.length
                    );

                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handlePickTemplate(tpl)}
                        className={cn(
                          "group text-left rounded-16 border border-border-01 bg-gradient-to-b p-4 transition-all hover:border-[#343CED]/50 hover:shadow-md flex flex-col justify-between gap-3",
                          grad
                        )}
                      >
                        <div className="flex flex-col gap-2.5">
                          <div className="flex items-center justify-between gap-2">
                            {/* Works-with icons + overflow */}
                            <div className="flex items-center gap-1.5">
                              {visibleTools.map((toolId) => (
                                <CatalogToolBadge
                                  key={toolId}
                                  toolId={toolId}
                                  size="sm"
                                />
                              ))}
                              {overflowCount > 0 && (
                                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border-01 bg-background-neutral-00 px-1.5 text-[11px] font-semibold text-text-03">
                                  +{overflowCount}
                                </span>
                              )}
                            </div>

                            {/* Department uppercase tag */}
                            <span
                              className={cn(
                                "text-[11px] font-semibold uppercase tracking-wider",
                                tagColor
                              )}
                            >
                              {tpl.department}
                            </span>
                          </div>

                          <div>
                            <h3 className="text-[15px] font-semibold text-text-05 group-hover:text-[#0969DA] dark:group-hover:text-[#93C5FD] transition-colors">
                              {tpl.name}
                            </h3>
                            <p className="mt-1 text-[13px] text-text-03 leading-relaxed line-clamp-2">
                              {tpl.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border-01/50">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {scheduleTag && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-background-neutral-00/90 border border-border-01 px-2 py-0.5 text-[11px] font-medium text-text-04">
                                <CalendarClock className="h-3 w-3 text-[#0969DA]" />
                                {scheduleTag}
                              </span>
                            )}
                            {tpl.workflow_mode === "steps" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-background-neutral-00/90 border border-border-01 px-2 py-0.5 text-[11px] font-medium text-text-04">
                                <GitBranch className="h-3 w-3 text-[#6D28D9]" />
                                Multi-step flow
                              </span>
                            )}
                            {tpl.review_before_acting && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-background-neutral-00/90 border border-border-01 px-2 py-0.5 text-[11px] font-medium text-text-04">
                                <ShieldCheck className="h-3 w-3 text-emerald-600" />
                                Review gate
                              </span>
                            )}
                          </div>

                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0969DA] dark:text-[#93C5FD] opacity-85 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
                            Use template
                            <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
