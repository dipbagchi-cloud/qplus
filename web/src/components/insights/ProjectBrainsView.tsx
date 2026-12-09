"use client";

import React, { useMemo, useState } from "react";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { SvgBookOpen } from "@opal/icons";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { ThreeDotsLoader } from "@/components/Loading";
import { cn } from "@opal/utils";
import {
  AreaTrendCard,
  formatCompactNumber,
  KpiSparkCard,
  RankedBarList,
} from "./InsightsKit";
import type { ProjectBrainsResponse } from "./types";

export default function ProjectBrainsView() {
  const [days, setDays] = useState(30);
  const [search, setSearch] = useState("");

  const { data, isLoading, error } = useSWR<ProjectBrainsResponse>(
    `/api/admin/insights/project-brains?days=${days}`,
    errorHandlingFetcher
  );

  const filteredProjects = useMemo(() => {
    const rows = data?.projects ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.owner_name.toLowerCase().includes(q) ||
        String(p.id).includes(q)
    );
  }, [data?.projects, search]);

  return (
    <SettingsLayouts.Root>
      <SettingsLayouts.Header
        icon={SvgBookOpen}
        title="Project brains"
        description="What project brains capture, and how often they help answers."
        divider
      />
      <SettingsLayouts.Body>
        <div className="flex items-center justify-end">
          <div className="inline-flex rounded-12 border border-border-01 bg-background-neutral-00 p-1">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={cn(
                  "rounded-08 px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                  days === d
                    ? "bg-[#343CED] text-white"
                    : "text-text-03 hover:text-text-05"
                )}
              >
                Last {d} days
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 flex justify-center">
            <ThreeDotsLoader />
          </div>
        ) : error || !data ? (
          <div className="qcore-card-elevated p-6 text-sm text-rose-600">
            Unable to load Project Brains telemetry.
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Top 5 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <KpiSparkCard
                label="Pages Captured"
                value={data.kpis.pages_captured.value.toLocaleString()}
                deltaPct={data.kpis.pages_captured.delta_pct}
                days={Math.floor(days / 2)}
                subtitle="Captured artifacts & project files"
                sparklineValues={data.kpis.pages_captured.sparkline}
                accentColor="#343CED"
                topBorderColor="#343CED"
              />
              <KpiSparkCard
                label="Projects Active"
                value={data.kpis.projects_active.value.toLocaleString()}
                subtitle={`In the last ${days} days (${data.kpis.projects_active.total_projects} total)`}
                sparklineValues={[data.kpis.projects_active.value]}
                accentColor="#0B875B"
                topBorderColor="#0B875B"
              />
              <KpiSparkCard
                label="Preinject Calls"
                value={data.kpis.preinject_calls.value.toLocaleString()}
                deltaPct={data.kpis.preinject_calls.delta_pct}
                days={Math.floor(days / 2)}
                subtitle="Turn pre-inject lookups"
                sparklineValues={data.kpis.preinject_calls.sparkline}
                accentColor="#6D28D9"
                topBorderColor="#6D28D9"
              />
              <KpiSparkCard
                label="Hit Rate"
                value={`${data.kpis.hit_rate_pct.value}%`}
                deltaPct={data.kpis.hit_rate_pct.delta_pct}
                days={Math.floor(days / 2)}
                subtitle="Calls returning relevant context"
                sparklineValues={data.kpis.hit_rate_pct.sparkline}
                accentColor="#0284C7"
                topBorderColor="#0284C7"
              />
              <KpiSparkCard
                label="Synthesis Tokens"
                value={formatCompactNumber(data.kpis.synthesis_tokens.value)}
                deltaPct={data.kpis.synthesis_tokens.delta_pct}
                days={Math.floor(days / 2)}
                subtitle="Tokens generated from project brain"
                sparklineValues={data.kpis.synthesis_tokens.sparkline}
                accentColor="#D97706"
                topBorderColor="#D97706"
              />
            </div>

            {/* Area Trend */}
            <AreaTrendCard
              title="Pages Captured Per Day"
              points={data.pages_per_day.map((p) => ({
                date: p.date,
                value: p.count,
              }))}
              color="#343CED"
            />

            {/* Retrieval Efficacy + Brain Events Mix */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 qcore-card-elevated p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04 mb-3">
                    Retrieval Efficacy
                  </h3>
                  <div className="divide-y divide-border-01/60 text-xs">
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-text-04">Preinject calls</span>
                      <span className="font-mono font-semibold text-text-05">
                        {data.retrieval_efficacy.preinject_calls.toLocaleString()}
                      </span>
                    </div>
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-text-04">Calls with at least one hit</span>
                      <span className="font-mono font-semibold text-text-05">
                        {data.retrieval_efficacy.calls_with_hit.toLocaleString()} (
                        {data.retrieval_efficacy.hit_rate_pct}%)
                      </span>
                    </div>
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-text-04">Average hits per successful call</span>
                      <span className="font-mono font-semibold text-text-05">
                        {data.retrieval_efficacy.avg_hits_per_call}
                      </span>
                    </div>
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-text-04">Context tokens sent</span>
                      <span className="font-mono font-semibold text-text-05">
                        {data.retrieval_efficacy.context_tokens_sent.toLocaleString()}
                      </span>
                    </div>
                    <div className="py-2 flex items-center justify-between">
                      <span className="text-text-04">Synthesis tokens returned</span>
                      <span className="font-mono font-semibold text-text-05">
                        {data.retrieval_efficacy.synthesis_tokens_returned.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-text-03">
                  A higher hit rate means project brains find relevant prior context more often.
                </p>
              </div>

              <div className="lg:col-span-5">
                <RankedBarList
                  title={`Brain Events (${days} Days)`}
                  barColor="#343CED"
                  items={data.brain_events_mix.map((e) => ({
                    label: e.event,
                    value: e.count,
                  }))}
                />
              </div>
            </div>

            {/* Projects Breakdown Table */}
            <div className="qcore-card-elevated overflow-hidden">
              <div className="px-4 py-3 border-b border-border-01 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                    Projects
                  </h3>
                  <span className="text-xs text-text-03">
                    {filteredProjects.length} projects
                  </span>
                </div>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search projects..."
                  className="input-normal rounded-08 px-3 py-1.5 text-xs text-text-05 w-64"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-01 bg-background-tint-01 text-[11px] uppercase tracking-wider text-text-03">
                    <tr>
                      <th className="px-4 py-2.5">Project</th>
                      <th className="px-4 py-2.5 text-right">Pages</th>
                      <th className="px-4 py-2.5 text-right">Preinject</th>
                      <th className="px-4 py-2.5 text-right">Hit rate</th>
                      <th className="px-4 py-2.5 text-right">Search</th>
                      <th className="px-4 py-2.5 text-right">Tokens out</th>
                      <th className="px-4 py-2.5">Last capture</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-01/60">
                    {filteredProjects.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-text-05">{p.name}</span>
                            {p.deleted_in_chat && (
                              <span className="rounded-full bg-amber-500/12 text-amber-800 px-2 py-0.5 text-[10px] font-medium">
                                Deleted in chat
                              </span>
                            )}
                            {p.no_captures_yet && (
                              <span className="rounded-full bg-background-tint-02 text-text-03 px-2 py-0.5 text-[10px] font-medium">
                                No captures yet
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-text-03 mt-0.5">
                            #{p.id} · {p.owner_name}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-text-05">
                          {p.pages}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-text-04">
                          {p.preinject}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-text-04">
                          {p.hit_rate_pct != null ? `${p.hit_rate_pct}%` : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-text-04">
                          {p.search}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-text-05">
                          {p.tokens_out.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-text-03 whitespace-nowrap">
                          {p.last_capture
                            ? new Date(p.last_capture).toLocaleString()
                            : "—"}
                        </td>
                      </tr>
                    ))}
                    {filteredProjects.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-6 text-text-03">
                          No projects found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
