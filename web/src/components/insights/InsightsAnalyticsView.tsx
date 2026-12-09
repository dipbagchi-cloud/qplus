"use client";

import React, { useMemo, useState } from "react";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { SvgActivity, SvgDownload } from "@opal/icons";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { ThreeDotsLoader } from "@/components/Loading";
import { cn } from "@opal/utils";
import {
  formatCompactNumber,
  formatCurrency,
  RankedBarList,
} from "./InsightsKit";
import type {
  InsightsAnalyticsResponse,
  InsightsOverviewResponse,
} from "./types";

type AnalyticsSubTab =
  | "errors"
  | "tokens"
  | "connectors"
  | "agents"
  | "people"
  | "observability";

const REASON_STYLE: Record<string, string> = {
  provider: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
  auth: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
  quota: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  timeout: "bg-orange-500/12 text-orange-700 dark:text-orange-300",
  tool: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
  unknown: "bg-background-tint-02 text-text-03",
};

export default function InsightsAnalyticsView() {
  const [days, setDays] = useState(30);
  const [groupId, setGroupId] = useState<string>("");
  const [userId, setUserId] = useState<string>("");
  const [modelName, setModelName] = useState<string>("");
  const [subTab, setSubTab] = useState<AnalyticsSubTab>("errors");
  const [peopleSearch, setPeopleSearch] = useState("");

  const queryString = useMemo(() => {
    const params = new URLSearchParams({ days: String(days) });
    if (groupId) params.set("group_id", groupId);
    if (userId) params.set("user_id", userId);
    if (modelName) params.set("model_name", modelName);
    return params.toString();
  }, [days, groupId, userId, modelName]);

  const { data: overview } = useSWR<InsightsOverviewResponse>(
    `/api/admin/insights/overview?${queryString}`,
    errorHandlingFetcher
  );
  const { data, isLoading, error } = useSWR<InsightsAnalyticsResponse>(
    `/api/admin/insights/analytics?${queryString}`,
    errorHandlingFetcher
  );

  const filteredPeople = useMemo(() => {
    const rows = data?.people ?? [];
    const q = peopleSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
    );
  }, [data?.people, peopleSearch]);

  const TABS: { id: AnalyticsSubTab; label: string }[] = [
    { id: "errors", label: "Errors & Reliability" },
    { id: "tokens", label: "Tokens & Cost" },
    { id: "connectors", label: "Knowledge & Connectors" },
    { id: "agents", label: "Agents & Workflows" },
    { id: "people", label: `People (${data?.people.length ?? 0})` },
    { id: "observability", label: "Observability / Langfuse" },
  ];

  return (
    <SettingsLayouts.Root>
      <SettingsLayouts.Header
        icon={SvgActivity}
        title="Insights Analytics"
        description="Requests, failure root causes, latency percentiles, connector indexing coverage, and user attribution."
        divider
      />
      <SettingsLayouts.Body>
        {/* Filter Strip */}
        <div className="qcore-card-elevated p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-text-03">Range</span>
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05 bg-background-neutral-00"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-text-03">Department / Group</span>
            <select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05 bg-background-neutral-00"
            >
              <option value="">All groups</option>
              {(overview?.filter_options.groups ?? []).map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-text-03">User</span>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05 bg-background-neutral-00"
            >
              <option value="">All users</option>
              {(overview?.filter_options.users ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold text-text-03">Model</span>
            <select
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05 bg-background-neutral-00"
            >
              <option value="">All models</option>
              {(overview?.filter_options.models ?? []).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <div className="flex justify-end">
            <a
              href={`/api/admin/insights/export.csv?${queryString}`}
              className="inline-flex items-center gap-1.5 rounded-08 border border-border-01 bg-background-tint-01 hover:bg-background-tint-02 px-3 py-1.5 text-xs font-semibold text-text-04 transition-colors"
            >
              <SvgDownload size={14} />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border-01 pb-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={cn(
                "rounded-10 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                subTab === t.id
                  ? "bg-[#343CED] text-white"
                  : "text-text-03 hover:bg-background-tint-01 hover:text-text-05"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="py-16 flex justify-center">
            <ThreeDotsLoader />
          </div>
        ) : error || !data ? (
          <div className="qcore-card-elevated p-6 text-sm text-rose-600">
            Failed to load analytics diagnostics.
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Summary 4-Card Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #343CED" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Calls
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {data.summary.total_calls.toLocaleString()}
                </div>
                <span className="text-[11px] text-text-03">
                  Avg {formatCompactNumber(data.summary.avg_tokens_per_request)} tokens/req
                </span>
              </div>

              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #E11D48" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Failed Calls
                </span>
                <div className="text-2xl font-bold font-mono text-rose-600 mt-1">
                  {data.summary.failed_calls.toLocaleString()} ({data.summary.failure_rate_pct}%)
                </div>
                <span className="text-[11px] text-text-03">
                  Classified across providers &amp; tools
                </span>
              </div>

              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #6D28D9" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Spend
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {formatCurrency(data.summary.total_cost_usd)}
                </div>
                <span className="text-[11px] text-text-03">
                  Grounded citations: {data.summary.grounded_rate_pct}%
                </span>
              </div>

              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #0B875B" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Latency (Avg / p95)
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {data.summary.avg_latency_ms
                    ? `${data.summary.avg_latency_ms}ms`
                    : "—"}
                </div>
                <span className="text-[11px] text-text-03">
                  {data.summary.p95_latency_ms
                    ? `p95: ${data.summary.p95_latency_ms}ms`
                    : "Streaming telemetry builds on new calls"}
                </span>
              </div>
            </div>

            {subTab === "errors" && (
              <div className="qcore-card-elevated overflow-hidden">
                <div className="px-4 py-3 border-b border-border-01 flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                      Failed Calls by Model
                    </h3>
                    <p className="text-[11px] text-text-03">
                      Every non-ok call grouped by model and failure reason.
                    </p>
                  </div>
                </div>
                {data.failed_calls_by_model.length === 0 ? (
                  <p className="p-6 text-xs text-text-03">
                    Zero failed LLM calls in the selected timeframe.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-border-01 bg-background-tint-01 text-[11px] uppercase tracking-wider text-text-03">
                        <tr>
                          <th className="px-4 py-2.5">Model</th>
                          <th className="px-4 py-2.5">Reason</th>
                          <th className="px-4 py-2.5 text-right">Count</th>
                          <th className="px-4 py-2.5 text-right">Users</th>
                          <th className="px-4 py-2.5">Last</th>
                          <th className="px-4 py-2.5">Last Message</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-01/60">
                        {data.failed_calls_by_model.map((row, idx) => (
                          <tr key={`${row.model}-${row.reason}-${idx}`}>
                            <td className="px-4 py-2.5 font-semibold text-text-05">
                              {row.model}
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize",
                                  REASON_STYLE[row.reason] ?? REASON_STYLE.unknown
                                )}
                              >
                                {row.reason}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold text-text-05">
                              {row.count}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-text-03">
                              {row.users}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-[11px] text-text-03 whitespace-nowrap">
                              {row.last_seen
                                ? new Date(row.last_seen).toLocaleString()
                                : "—"}
                            </td>
                            <td className="px-4 py-2.5 text-text-03 max-w-md truncate">
                              {row.last_message}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {subTab === "tokens" && overview && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <RankedBarList
                  title="Tokens by Department"
                  barColor="#343CED"
                  items={overview.departments.map((d) => ({
                    label: d.department,
                    value: d.tokens,
                    hint: `${d.requests} requests · ${formatCurrency(d.cost_usd)}`,
                  }))}
                />
                <RankedBarList
                  title="Tokens by User"
                  barColor="#6D28D9"
                  items={overview.top_users.map((u) => ({
                    label: u.name,
                    value: u.tokens,
                    hint: `${formatCurrency(u.cost_usd)}`,
                  }))}
                />
              </div>
            )}

            {subTab === "connectors" && (
              <div className="qcore-card-elevated overflow-hidden">
                <div className="px-4 py-3 border-b border-border-01">
                  <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                    Knowledge Connectors ({data.connectors.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border-01 bg-background-tint-01 text-[11px] uppercase tracking-wider text-text-03">
                      <tr>
                        <th className="px-4 py-2.5">Connector</th>
                        <th className="px-4 py-2.5">Source</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Docs Indexed</th>
                        <th className="px-4 py-2.5">Last Successful Sync</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-01/60">
                      {data.connectors.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-2.5 font-semibold text-text-05">
                            {c.name}
                          </td>
                          <td className="px-4 py-2.5 capitalize text-text-03">
                            {c.source}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                c.in_error
                                  ? "bg-rose-500/12 text-rose-700"
                                  : "bg-[#0B875B]/12 text-[#0B875B]"
                              )}
                            >
                              {c.in_error ? "Error" : c.status}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-text-05">
                            {c.docs_indexed.toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-text-03">
                            {c.last_synced
                              ? new Date(c.last_synced).toLocaleString()
                              : "Never"}
                          </td>
                        </tr>
                      ))}
                      {data.connectors.length === 0 && (
                        <tr>
                          <td colSpan={5} className="p-6 text-text-03">
                            No connectors configured yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {subTab === "agents" && (
              <div className="qcore-card-elevated overflow-hidden">
                <div className="px-4 py-3 border-b border-border-01">
                  <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                    Top Agents by Volume &amp; Cost ({data.top_agents.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border-01 bg-background-tint-01 text-[11px] uppercase tracking-wider text-text-03">
                      <tr>
                        <th className="px-4 py-2.5">Agent</th>
                        <th className="px-4 py-2.5 text-right">Messages</th>
                        <th className="px-4 py-2.5 text-right">Unique Users</th>
                        <th className="px-4 py-2.5 text-right">Tokens</th>
                        <th className="px-4 py-2.5 text-right">Cost (USD)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-01/60">
                      {data.top_agents.map((a) => (
                        <tr key={a.persona_id}>
                          <td className="px-4 py-2.5 font-semibold text-text-05">
                            {a.name}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {a.messages.toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {a.unique_users}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {formatCompactNumber(a.tokens)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold">
                            {formatCurrency(a.cost_usd)}
                          </td>
                        </tr>
                      ))}
                      {data.top_agents.length === 0 && (
                        <tr>
                          <td colSpan={5} className="p-6 text-text-03">
                            No agent activity recorded in this window.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {subTab === "people" && (
              <div className="qcore-card-elevated overflow-hidden">
                <div className="px-4 py-3 border-b border-border-01 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                    People Usage Breakdown
                  </h3>
                  <input
                    type="search"
                    value={peopleSearch}
                    onChange={(e) => setPeopleSearch(e.target.value)}
                    placeholder="Filter by name or email..."
                    className="input-normal rounded-08 px-3 py-1 text-xs text-text-05 w-60"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border-01 bg-background-tint-01 text-[11px] uppercase tracking-wider text-text-03">
                      <tr>
                        <th className="px-4 py-2.5">User</th>
                        <th className="px-4 py-2.5 text-right">Requests</th>
                        <th className="px-4 py-2.5 text-right">Tokens</th>
                        <th className="px-4 py-2.5 text-right">Spend</th>
                        <th className="px-4 py-2.5">Top Model</th>
                        <th className="px-4 py-2.5 text-right">Satisfaction</th>
                        <th className="px-4 py-2.5">Last Active</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-01/60">
                      {filteredPeople.map((p) => (
                        <tr key={p.user_id}>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-text-05">{p.name}</div>
                            <div className="text-[11px] text-text-03">{p.email}</div>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {p.requests.toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {formatCompactNumber(p.tokens)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold">
                            {formatCurrency(p.cost_usd)}
                          </td>
                          <td className="px-4 py-2.5 text-text-03">
                            {p.favorite_model}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {p.satisfaction_pct != null ? `${p.satisfaction_pct}%` : "—"}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-text-03">
                            {p.last_active
                              ? new Date(p.last_active).toLocaleDateString()
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {subTab === "observability" && (
              <div className="qcore-card-elevated p-5 flex flex-col gap-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                  LLM Observability &amp; Tracing Integrations
                </h3>
                <p className="text-xs text-text-03">
                  Live trace status read from backend environment configuration.
                </p>
                <div className="divide-y divide-border-01/60 text-xs">
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="font-medium text-text-04">Langfuse Tracing</span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                        data.observability.langfuse_configured
                          ? "bg-[#0B875B]/12 text-[#0B875B]"
                          : "bg-amber-500/15 text-amber-800"
                      )}
                    >
                      {data.observability.langfuse_configured
                        ? `Connected (${data.observability.langfuse_host})`
                        : "Not Configured"}
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="font-medium text-text-04">Braintrust Evals</span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                        data.observability.braintrust_configured
                          ? "bg-[#0B875B]/12 text-[#0B875B]"
                          : "bg-background-tint-02 text-text-03"
                      )}
                    >
                      {data.observability.braintrust_configured
                        ? "Connected"
                        : "Not Configured"}
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="font-medium text-text-04">
                      Gateway Telemetry Metering
                    </span>
                    <span className="rounded-full bg-[#343CED]/10 text-[#343CED] px-2.5 py-0.5 text-[11px] font-semibold">
                      Active (PostgreSQL llm_telemetry_event)
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
