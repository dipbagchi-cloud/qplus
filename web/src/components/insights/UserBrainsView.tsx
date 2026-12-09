"use client";

import React, { useMemo, useState } from "react";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { Button } from "@opal/components";
import { SvgRefreshCw, SvgUserSync } from "@opal/icons";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { toast } from "@/hooks/useToast";
import { ThreeDotsLoader } from "@/components/Loading";
import { cn } from "@opal/utils";
import {
  AreaTrendCard,
  formatCurrency,
  KpiSparkCard,
  RankedBarList,
} from "./InsightsKit";
import type { BrainSettingsState, UserBrainsResponse } from "./types";

const SWITCH_ITEMS: {
  key: keyof Omit<
    BrainSettingsState,
    "dreaming_grace_period_days" | "updated_at"
  >;
  label: string;
  desc: string;
}[] = [
  {
    key: "user_brain_enabled",
    label: "User Brain",
    desc: "Turns personal memory capture and persona-aware retrieval on or off across the workspace.",
  },
  {
    key: "auto_capture_facts",
    label: "Auto-Capture Facts",
    desc: "Extracts durable preferences, role context, and ongoing initiatives from conversations.",
  },
  {
    key: "preinject_persona_context",
    label: "Pre-inject Persona Context",
    desc: "Prepends high-signal persona memories at the start of chat turns.",
  },
  {
    key: "project_cross_sync",
    label: "Project Cross-Sync",
    desc: "Allows project context and user preferences to reinforce each other when allowed.",
  },
  {
    key: "nightly_pass_enabled",
    label: "Nightly Pass",
    desc: "Consolidates duplicate facts and synthesizes clean user memory summaries overnight.",
  },
  {
    key: "memory_decay_enabled",
    label: "Stale Memory Decay",
    desc: "Archives unreferenced temporary memories after the dreaming grace period expires.",
  },
];

export default function UserBrainsView() {
  const [days, setDays] = useState(30);
  const [search, setSearch] = useState("");
  const [graceDaysInput, setGraceDaysInput] = useState<string | null>(null);
  const [savingSwitch, setSavingSwitch] = useState<string | null>(null);
  const [runningPass, setRunningPass] = useState(false);

  const { data, isLoading, error, mutate } = useSWR<UserBrainsResponse>(
    `/api/admin/insights/user-brains?days=${days}`,
    errorHandlingFetcher
  );

  const filteredPeople = useMemo(() => {
    const rows = data?.people ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.user_id.toLowerCase().includes(q)
    );
  }, [data?.people, search]);

  const toggleSwitch = async (
    key: keyof Omit<
      BrainSettingsState,
      "dreaming_grace_period_days" | "updated_at"
    >,
    nextVal: boolean
  ) => {
    setSavingSwitch(key);
    try {
      const resp = await fetch("/api/admin/insights/user-brains/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: nextVal }),
      });
      if (!resp.ok) throw new Error("Failed");
      toast.success("User brain setting updated");
      await mutate();
    } catch {
      toast.error("Failed to update setting");
    } finally {
      setSavingSwitch(null);
    }
  };

  const handleSaveGrace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const val = Number(
      graceDaysInput ?? data.settings.dreaming_grace_period_days
    );
    try {
      const resp = await fetch("/api/admin/insights/user-brains/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dreaming_grace_period_days: Math.max(0, val) }),
      });
      if (!resp.ok) throw new Error("Failed");
      setGraceDaysInput(null);
      toast.success("Dreaming grace period saved");
      await mutate();
    } catch {
      toast.error("Failed to save grace period");
    }
  };

  const handleRunNightlyNow = async () => {
    setRunningPass(true);
    try {
      const resp = await fetch("/api/admin/insights/user-brains/run-nightly", {
        method: "POST",
      });
      if (!resp.ok) throw new Error("Failed");
      const res = await resp.json();
      toast.success(
        `Consolidated ${res.users_processed} users (${res.pages_merged} duplicate facts merged)`
      );
      await mutate();
    } catch {
      toast.error("Failed to run consolidation pass");
    } finally {
      setRunningPass(false);
    }
  };

  return (
    <SettingsLayouts.Root>
      <SettingsLayouts.Header
        icon={SvgUserSync}
        title="User brains"
        description="User personas, scheduled runs, and per-person memory and signal breakdown."
        divider
      />
      <SettingsLayouts.Body>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-text-03">
            Aggregate operational telemetry &amp; controls — individual memory contents remain private to each user.
          </span>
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
            Unable to load User Brains dashboard.
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Top 5 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <KpiSparkCard
                label="Active Users With Brain"
                value={data.kpis.active_users_with_brain.toLocaleString()}
                subtitle={`Of ${data.kpis.total_seats} active seats`}
                sparklineValues={data.events_over_time.map((e) => e.count)}
                accentColor="#343CED"
                topBorderColor="#343CED"
              />
              <KpiSparkCard
                label="Brain Pages"
                value={data.kpis.pages.toLocaleString()}
                subtitle="Structured persona & memory nodes"
                sparklineValues={data.events_over_time.map((e) => e.count)}
                accentColor="#6D28D9"
                topBorderColor="#6D28D9"
              />
              <KpiSparkCard
                label="Facts Learned"
                value={data.kpis.facts_learned.toLocaleString()}
                subtitle={`${data.kpis.facts_in_window} added in last ${days}d`}
                sparklineValues={data.events_over_time.map((e) => e.count)}
                accentColor="#0B875B"
                topBorderColor="#0B875B"
              />
              <KpiSparkCard
                label="Cost (USD)"
                value={formatCurrency(data.kpis.cost_usd)}
                subtitle="Learning & nightly consolidation"
                sparklineValues={data.cost_per_day.map((c) => c.cost_usd)}
                accentColor="#D97706"
                topBorderColor="#D97706"
              />
              <KpiSparkCard
                label="Adoption Rate"
                value={`${data.kpis.acceptance_rate_pct}%`}
                subtitle="Eligible seats with active memories"
                sparklineValues={[data.kpis.acceptance_rate_pct]}
                accentColor="#0284C7"
                topBorderColor="#0284C7"
              />
            </div>

            {/* Operational Switches */}
            <div className="qcore-card-elevated p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                  Switches &amp; Consolidation Controls
                </h3>
                <Button
                  icon={SvgRefreshCw}
                  size="sm"
                  disabled={runningPass}
                  onClick={() => void handleRunNightlyNow()}
                >
                  {runningPass ? "Running Pass..." : "Run Pass Now"}
                </Button>
              </div>

              <div className="divide-y divide-border-01/60">
                {SWITCH_ITEMS.map((item) => {
                  const enabled = Boolean(data.settings[item.key]);
                  const busy = savingSwitch === item.key;
                  return (
                    <div
                      key={item.key}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-text-05">
                          {item.label}
                        </div>
                        <div className="text-xs text-text-03 mt-0.5">
                          {item.desc}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            enabled
                              ? "bg-[#0B875B]/12 text-[#0B875B]"
                              : "bg-background-tint-02 text-text-03"
                          )}
                        >
                          {enabled ? "On" : "Off"}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void toggleSwitch(item.key, !enabled)}
                          className="rounded-08 border border-border-01 bg-background-neutral-00 hover:bg-background-tint-02 px-3 py-1 text-xs font-semibold text-text-04 transition-colors cursor-pointer"
                        >
                          {busy ? "Saving..." : enabled ? "Turn Off" : "Turn On"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleSaveGrace}
                className="pt-2 border-t border-border-01/60 flex flex-wrap items-center gap-3 text-xs"
              >
                <span className="font-semibold text-text-04">
                  Dreaming grace period (days):
                </span>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={
                    graceDaysInput ??
                    String(data.settings.dreaming_grace_period_days)
                  }
                  onChange={(e) => setGraceDaysInput(e.target.value)}
                  className="input-normal rounded-08 px-2.5 py-1 text-xs w-20 text-text-05"
                />
                <Button type="submit" size="sm" prominence="secondary">
                  Save
                </Button>
              </form>
            </div>

            {/* 2-Up Trends */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <AreaTrendCard
                title="Events Logged Over Time"
                points={data.events_over_time.map((e) => ({
                  date: e.date,
                  value: e.count,
                }))}
                color="#343CED"
              />
              <AreaTrendCard
                title="Cost Per Day (Learning & Nightly Pass)"
                points={data.cost_per_day.map((c) => ({
                  date: c.date,
                  value: c.cost_usd,
                }))}
                color="#D97706"
                valueFormatter={formatCurrency}
              />
            </div>

            {/* Breakdown Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7">
                <RankedBarList
                  title="Pages by Kind"
                  barColor="#343CED"
                  items={data.pages_by_kind.map((k) => ({
                    label: k.kind,
                    value: k.count,
                  }))}
                />
              </div>

              <div className="lg:col-span-5 flex flex-col gap-4">
                <RankedBarList
                  title="Signals by Source"
                  barColor="#6D28D9"
                  items={data.signals_by_source.map((s) => ({
                    label: s.source,
                    value: s.count,
                  }))}
                />

                <div className="qcore-card-elevated p-4 flex flex-col gap-2 text-xs">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
                    Nightly Queue
                  </h3>
                  <div className="flex justify-between">
                    <span className="text-text-03">Eligible users</span>
                    <span className="font-mono font-semibold text-text-05">
                      {data.nightly_queue.eligible_users}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-03">Waiting</span>
                    <span className="font-mono font-semibold text-text-05">
                      {data.nightly_queue.waiting}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-03">Running</span>
                    <span className="font-mono font-semibold text-[#343CED]">
                      {data.nightly_queue.running}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-03">Failed in last 7 days</span>
                    <span className="font-mono font-semibold text-text-05">
                      {data.nightly_queue.failed_last_7d}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Nightly Passes Table */}
            <div className="qcore-card-elevated overflow-hidden">
              <div className="px-4 py-3 border-b border-border-01">
                <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                  Nightly Passes
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-01 bg-background-tint-01 text-[11px] uppercase tracking-wider text-text-03">
                    <tr>
                      <th className="px-4 py-2.5">Started</th>
                      <th className="px-4 py-2.5">Mode</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Users</th>
                      <th className="px-4 py-2.5 text-right">Rewritten</th>
                      <th className="px-4 py-2.5 text-right">Merged</th>
                      <th className="px-4 py-2.5 text-right">Tokens</th>
                      <th className="px-4 py-2.5 text-right">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-01/60">
                    {data.nightly_passes.map((run) => (
                      <tr key={run.id}>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-text-04">
                          {new Date(run.started_at).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 capitalize text-text-03">
                          {run.mode}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="rounded-full bg-[#0B875B]/12 text-[#0B875B] px-2 py-0.5 text-[10px] font-semibold">
                            {run.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {run.users_processed}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {run.pages_rewritten}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {run.pages_merged}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          {run.tokens_used.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">
                          {formatCurrency(run.cost_usd)}
                        </td>
                      </tr>
                    ))}
                    {data.nightly_passes.length === 0 && (
                      <tr>
                        <td colSpan={8} className="p-6 text-text-03">
                          No consolidation passes run yet. Click &ldquo;Run Pass Now&rdquo; above to trigger an immediate pass.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* People Table */}
            <div className="qcore-card-elevated overflow-hidden">
              <div className="px-4 py-3 border-b border-border-01 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                    People
                  </h3>
                  <span className="text-xs text-text-03">
                    {filteredPeople.length} people
                  </span>
                </div>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, email or id..."
                  className="input-normal rounded-08 px-3 py-1.5 text-xs text-text-05 w-64"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-01 bg-background-tint-01 text-[11px] uppercase tracking-wider text-text-03">
                    <tr>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5 text-right">Pages</th>
                      <th className="px-4 py-2.5 text-right">Facts learned</th>
                      <th className="px-4 py-2.5 text-right">Cost</th>
                      <th className="px-4 py-2.5">Last nightly</th>
                      <th className="px-4 py-2.5">Last active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-01/60">
                    {filteredPeople.map((p) => (
                      <tr key={p.user_id}>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-text-05">{p.name}</div>
                          <div className="text-[11px] text-text-03">
                            {p.email} · {p.user_id}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-text-05">
                          {p.pages}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-text-04">
                          {p.facts_learned}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-text-05">
                          {formatCurrency(p.cost_usd)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-text-03 whitespace-nowrap">
                          {p.last_nightly
                            ? new Date(p.last_nightly).toLocaleString()
                            : "—"}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-text-03 whitespace-nowrap">
                          {p.last_active
                            ? new Date(p.last_active).toLocaleString()
                            : "—"}
                        </td>
                      </tr>
                    ))}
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
