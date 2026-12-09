"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { Button } from "@opal/components";
import { SvgBarChart, SvgDownload, SvgRefreshCw } from "@opal/icons";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { ThreeDotsLoader } from "@/components/Loading";
import { cn } from "@opal/utils";
import {
  ActivityCalendarHeatmap,
  AreaTrendCard,
  formatCompactNumber,
  formatCurrency,
  KpiSparkCard,
  ModelMixDonut,
  RankedBarList,
  WorkHoursHeatmap,
} from "./InsightsKit";
import type { InsightsOverviewResponse } from "./types";

const RANGE_OPTIONS = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
];

export default function InsightsOverviewView({
  title = "Insights Overview",
}: {
  title?: string;
}) {
  const [days, setDays] = useState<number>(30);
  const [granularity, setGranularity] = useState<"daily" | "weekly">("daily");

  const { data, isLoading, error, mutate } = useSWR<InsightsOverviewResponse>(
    `/api/admin/insights/overview?days=${days}`,
    errorHandlingFetcher
  );

  const chartSeries = useMemo(() => {
    const raw = data?.time_series ?? [];
    if (granularity === "daily" || raw.length <= 14) return raw;
    const grouped: typeof raw = [];
    for (let i = 0; i < raw.length; i += 7) {
      const slice = raw.slice(i, i + 7);
      if (slice.length === 0) continue;
      grouped.push({
        date: slice[0]!.date,
        tokens: slice.reduce((a, b) => a + b.tokens, 0),
        input_tokens: slice.reduce((a, b) => a + b.input_tokens, 0),
        output_tokens: slice.reduce((a, b) => a + b.output_tokens, 0),
        cost_usd: Number(
          slice.reduce((a, b) => a + b.cost_usd, 0).toFixed(4)
        ),
        requests: slice.reduce((a, b) => a + b.requests, 0),
        errors: slice.reduce((a, b) => a + b.errors, 0),
        likes: slice.reduce((a, b) => a + b.likes, 0),
        dislikes: slice.reduce((a, b) => a + b.dislikes, 0),
      });
    }
    return grouped;
  }, [data?.time_series, granularity]);

  const seriesTokens = useMemo(
    () => (data?.time_series ?? []).map((p) => p.tokens),
    [data?.time_series]
  );
  const seriesCost = useMemo(
    () => (data?.time_series ?? []).map((p) => p.cost_usd),
    [data?.time_series]
  );
  const seriesRequests = useMemo(
    () => (data?.time_series ?? []).map((p) => p.requests),
    [data?.time_series]
  );
  const seriesErrors = useMemo(
    () => (data?.time_series ?? []).map((p) => p.errors),
    [data?.time_series]
  );
  const seriesLikes = useMemo(
    () => (data?.time_series ?? []).map((p) => p.likes),
    [data?.time_series]
  );

  return (
    <SettingsLayouts.Root>
      <SettingsLayouts.Header
        icon={SvgBarChart}
        title={title}
        description="Key metrics, token economics, model reliability, and adoption across the q.core gateway."
        divider
      />
      <SettingsLayouts.Body>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 rounded-12 border border-border-01 bg-background-neutral-00 p-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setDays(opt.days)}
                className={cn(
                  "rounded-08 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  days === opt.days
                    ? "bg-[#343CED] text-white"
                    : "text-text-03 hover:text-text-05"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-12 border border-border-01 bg-background-neutral-00 p-1">
              {(["daily", "weekly"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setGranularity(mode)}
                  className={cn(
                    "rounded-08 px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer",
                    granularity === mode
                      ? "bg-background-tint-02 text-text-05 font-semibold"
                      : "text-text-03 hover:text-text-05"
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>

            <a
              href={`/api/admin/insights/export.csv?days=${days}`}
              className="inline-flex items-center gap-1.5 rounded-12 border border-border-01 bg-background-neutral-00 hover:bg-background-tint-02 px-3 py-1.5 text-xs font-semibold text-text-04 transition-colors"
            >
              <SvgDownload size={14} />
              <span>Export CSV</span>
            </a>

            <Button
              icon={SvgRefreshCw}
              prominence="secondary"
              size="sm"
              onClick={() => void mutate()}
            >
              Refresh
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 flex justify-center">
            <ThreeDotsLoader />
          </div>
        ) : error || !data ? (
          <div className="qcore-card-elevated p-6 text-sm text-rose-600">
            Unable to load Insights overview metrics. Verify backend telemetry migration is applied.
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Top 6 Hero KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
              <KpiSparkCard
                label="Total Tokens"
                value={formatCompactNumber(data.kpis.total_tokens.value)}
                deltaPct={data.kpis.total_tokens.delta_pct}
                days={days}
                subtitle={`In: ${formatCompactNumber(data.kpis.total_tokens.input_tokens)} · Out: ${formatCompactNumber(data.kpis.total_tokens.output_tokens)}`}
                sparklineValues={seriesTokens}
                accentColor="#343CED"
                topBorderColor="#343CED"
              />
              <KpiSparkCard
                label="Total Cost"
                value={formatCurrency(data.kpis.total_cost_usd.value)}
                deltaPct={data.kpis.total_cost_usd.delta_pct}
                days={days}
                subtitle="Model rate-card metered USD"
                sparklineValues={seriesCost}
                accentColor="#D97706"
                topBorderColor="#D97706"
              />
              <KpiSparkCard
                label="Total Requests"
                value={formatCompactNumber(data.kpis.total_requests.value)}
                deltaPct={data.kpis.total_requests.delta_pct}
                days={days}
                subtitle={`${data.kpis.total_requests.sessions.toLocaleString()} chat sessions`}
                sparklineValues={seriesRequests}
                accentColor="#6D28D9"
                topBorderColor="#6D28D9"
              />
              <KpiSparkCard
                label="Active Users"
                value={data.kpis.active_users.value.toLocaleString()}
                deltaPct={data.kpis.active_users.delta_pct}
                days={days}
                subtitle={`${data.kpis.active_users.adoption_pct}% of ${data.kpis.active_users.total_seats} active seats`}
                sparklineValues={seriesRequests}
                accentColor="#0B875B"
                topBorderColor="#0B875B"
              />
              <KpiSparkCard
                label="Grounded & Accuracy"
                value={`${data.kpis.satisfaction.grounded_rate_pct}%`}
                deltaPct={data.kpis.satisfaction.delta_pct}
                days={days}
                subtitle={`Likes: ${data.kpis.satisfaction.likes} · Dislikes: ${data.kpis.satisfaction.dislikes} (${data.kpis.satisfaction.value}% +)`}
                sparklineValues={seriesLikes}
                accentColor="#0284C7"
                topBorderColor="#0284C7"
              />
              <KpiSparkCard
                label="Reliability & Speed"
                value={`${data.kpis.reliability.value}%`}
                deltaPct={data.kpis.reliability.delta_pct}
                days={days}
                subtitle={
                  data.kpis.reliability.p95_latency_ms
                    ? `p95: ${data.kpis.reliability.p95_latency_ms}ms · ${data.kpis.reliability.failed_requests} failed`
                    : `${data.kpis.reliability.failed_requests} failed requests`
                }
                sparklineValues={seriesErrors}
                accentColor="#0D9488"
                topBorderColor="#0D9488"
              />
            </div>

            {/* 3-Up Trend Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <AreaTrendCard
                title="Token Usage Over Time"
                points={chartSeries.map((p) => ({ date: p.date, value: p.tokens }))}
                color="#343CED"
              />
              <AreaTrendCard
                title="Cost Over Time (USD)"
                points={chartSeries.map((p) => ({
                  date: p.date,
                  value: p.cost_usd,
                }))}
                color="#D97706"
                valueFormatter={formatCurrency}
              />
              <AreaTrendCard
                title="Requests Over Time"
                points={chartSeries.map((p) => ({
                  date: p.date,
                  value: p.requests,
                }))}
                color="#6D28D9"
              />
            </div>

            {/* Feedback & Dislike Intelligence Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 qcore-card-elevated p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
                      Feedback — Positive vs Negative Over Time
                    </h3>
                    <p className="text-[11px] text-text-03">
                      {data.kpis.satisfaction.likes} thumbs up ·{" "}
                      {data.kpis.satisfaction.dislikes} thumbs down in selected range
                    </p>
                  </div>
                </div>
                <div className="h-32 flex items-end gap-1.5 pt-2 border-b border-border-01/60">
                  {chartSeries.map((pt) => {
                    const maxFb = Math.max(
                      1,
                      ...chartSeries.map((x) => x.likes + x.dislikes)
                    );
                    const likeH = Math.round((pt.likes / maxFb) * 90);
                    const dislikeH = Math.round((pt.dislikes / maxFb) * 90);
                    return (
                      <div
                        key={pt.date}
                        title={`${pt.date}: +${pt.likes} / -${pt.dislikes}`}
                        className="flex-1 flex flex-col items-center justify-end gap-0.5 h-full"
                      >
                        {pt.likes > 0 && (
                          <div
                            className="w-full max-w-[14px] rounded-t-xs bg-[#0B875B]"
                            style={{ height: `${Math.max(4, likeH)}%` }}
                          />
                        )}
                        {pt.dislikes > 0 && (
                          <div
                            className="w-full max-w-[14px] rounded-t-xs bg-rose-500"
                            style={{ height: `${Math.max(4, dislikeH)}%` }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 qcore-card-elevated p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
                    Why Answers Were Rated Negative
                  </h3>
                  {data.negative_reasons.length === 0 ? (
                    <p className="text-xs text-text-03 mt-3">
                      No negative ratings recorded in this period.
                    </p>
                  ) : (
                    <div className="mt-3 flex flex-col gap-2">
                      {data.negative_reasons.slice(0, 4).map((r) => (
                        <div
                          key={r.reason}
                          className="flex items-center justify-between text-xs rounded-08 bg-background-tint-01 px-2.5 py-1.5"
                        >
                          <span className="text-text-04 truncate">{r.reason}</span>
                          <span className="font-mono font-semibold text-rose-600">
                            {r.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <Link
                  href={"/admin/insights/analytics" as Route}
                  className="text-xs font-semibold text-[#343CED] hover:underline"
                >
                  Open detailed diagnostics in Analytics →
                </Link>
              </div>
            </div>

            {/* 3-Column Leaderboards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <ModelMixDonut
                models={data.models}
                totalRequests={data.kpis.total_requests.value}
              />
              <RankedBarList
                title="Cost by Model (USD)"
                barColor="#D97706"
                valueFormatter={formatCurrency}
                items={data.models.map((m) => ({
                  label: m.model,
                  value: m.cost_usd,
                  hint: `${m.requests} requests · ${formatCompactNumber(m.tokens)} tokens`,
                }))}
              />
              <RankedBarList
                title="Top Users by Tokens"
                barColor="#343CED"
                items={data.top_users.map((u) => ({
                  label: u.name,
                  value: u.tokens,
                  hint: `${u.email} · ${formatCurrency(u.cost_usd)}`,
                }))}
              />
            </div>

            {/* Projects, Agents & Governance Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="qcore-card-elevated p-4 flex flex-col justify-between gap-3">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
                  Projects &amp; Citation Activity
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[11px] text-text-03 block">Projects</span>
                    <span className="text-xl font-bold font-mono text-text-05">
                      {data.project_activity.active_projects}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-text-03 block">Sessions</span>
                    <span className="text-xl font-bold font-mono text-text-05">
                      {data.project_activity.project_sessions}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-text-03 block">Grounded</span>
                    <span className="text-xl font-bold font-mono text-[#0B875B]">
                      {data.project_activity.grounded_rate_pct}%
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-text-03">
                  {data.project_activity.project_replies} contextual assistant replies inside projects.
                </p>
              </div>

              <div className="qcore-card-elevated p-4 flex flex-col justify-between gap-3">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
                  Autonomous Agents &amp; Schedules
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[11px] text-text-03 block">Scheduled</span>
                    <span className="text-xl font-bold font-mono text-[#343CED]">
                      {data.agent_activity.scheduled_workflows}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-text-03 block">Total Runs</span>
                    <span className="text-xl font-bold font-mono text-text-05">
                      {data.agent_activity.total_runs}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-text-03 block">Pending Review</span>
                    <span className="text-xl font-bold font-mono text-amber-600">
                      {data.agent_activity.pending_reviews}
                    </span>
                  </div>
                </div>
                <Link
                  href={"/admin/workflows" as Route}
                  className="text-xs font-semibold text-[#343CED] hover:underline"
                >
                  Inspect workflow schedules &amp; runs →
                </Link>
              </div>

              <RankedBarList
                title="Prompts by Department & Group"
                barColor="#6D28D9"
                items={data.departments.map((d) => ({
                  label: d.department,
                  value: d.requests,
                  hint: `${formatCompactNumber(d.tokens)} tokens · ${formatCurrency(d.cost_usd)}`,
                }))}
              />
            </div>

            {/* Heatmaps */}
            <ActivityCalendarHeatmap data={data.activity_calendar} />
            <WorkHoursHeatmap matrix={data.work_hours_matrix} />

            {/* Recent Audit Activity */}
            <div className="qcore-card-elevated p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
                  Recent Audit Activity
                </h3>
                <Link
                  href={"/admin/insights/analytics" as Route}
                  className="text-xs font-semibold text-[#343CED] hover:underline"
                >
                  View all diagnostics
                </Link>
              </div>
              {data.recent_audit_activity.length === 0 ? (
                <p className="text-xs text-text-03">
                  No recent gateway telemetry events yet. Send a chat or run an agent workflow to stream live events.
                </p>
              ) : (
                <div className="divide-y divide-border-01/60">
                  {data.recent_audit_activity.slice(0, 6).map((ev, idx) => (
                    <div
                      key={`${ev.timestamp}-${idx}`}
                      className="py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-text-05 mr-2">
                          {ev.type}
                        </span>
                        <span className="text-text-03">{ev.subject}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                            ev.status === "ok" || ev.status === "completed"
                              ? "bg-[#0B875B]/10 text-[#0B875B]"
                              : "bg-rose-500/10 text-rose-600"
                          )}
                        >
                          {ev.detail}
                        </span>
                        <span className="font-mono text-[11px] text-text-03">
                          {new Date(ev.timestamp).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
