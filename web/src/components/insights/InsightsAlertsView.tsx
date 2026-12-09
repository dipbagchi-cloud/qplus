"use client";

import React, { useState } from "react";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { Button } from "@opal/components";
import { SvgBell, SvgPlusCircle, SvgTrash } from "@opal/icons";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { toast } from "@/hooks/useToast";
import { ThreeDotsLoader } from "@/components/Loading";
import { cn } from "@opal/utils";
import type { InsightsAlertsResponse } from "./types";

const METRIC_LABELS: Record<string, string> = {
  budget_pct: "Max Budget Utilization (%)",
  error_rate_pct: "24h Model Error Rate (%)",
  p95_latency_ms: "24h p95 Latency (ms)",
  connector_error: "Errored Connectors Count",
};

export default function InsightsAlertsView() {
  const { data, isLoading, error, mutate } = useSWR<InsightsAlertsResponse>(
    "/api/admin/insights/alerts",
    errorHandlingFetcher
  );

  const [name, setName] = useState("High Error Rate Alert");
  const [metric, setMetric] = useState("error_rate_pct");
  const [threshold, setThreshold] = useState("5");
  const [channel, setChannel] = useState("in_app");
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const resp = await fetch("/api/admin/insights/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          metric,
          operator: "gte",
          threshold: Number(threshold) || 5,
          window_minutes: 60,
          channel,
          target,
          enabled: true,
        }),
      });
      if (!resp.ok) throw new Error("Failed");
      toast.success("Alert rule created");
      await mutate();
    } catch {
      toast.error("Failed to create alert rule");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id: string) => {
    try {
      await fetch(`/api/admin/insights/alerts/${id}/toggle`, {
        method: "PATCH",
      });
      await mutate();
    } catch {
      toast.error("Failed to toggle rule");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/admin/insights/alerts/${id}`, { method: "DELETE" });
      toast.success("Alert rule deleted");
      await mutate();
    } catch {
      toast.error("Failed to delete rule");
    }
  };

  return (
    <SettingsLayouts.Root>
      <SettingsLayouts.Header
        icon={SvgBell}
        title="Alerts"
        description="Real-time spend thresholds, provider error spikes, latency SLA monitoring, and connector health rules."
        divider
      />
      <SettingsLayouts.Body>
        {isLoading ? (
          <div className="py-16 flex justify-center">
            <ThreeDotsLoader />
          </div>
        ) : error || !data ? (
          <div className="qcore-card-elevated p-6 text-sm text-rose-600">
            Unable to evaluate alert signals.
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Live Signals */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #E11D48" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  24h Error Rate
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {data.live_signals.error_rate_24h_pct}%
                </div>
              </div>
              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #D97706" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  24h p95 Latency
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {data.live_signals.p95_latency_24h_ms
                    ? `${data.live_signals.p95_latency_24h_ms}ms`
                    : "—"}
                </div>
              </div>
              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #343CED" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Peak Budget Utilization
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {data.live_signals.max_budget_utilization_pct}%
                </div>
              </div>
              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #0B875B" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Errored Connectors
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {data.live_signals.errored_connectors}
                </div>
              </div>
            </div>

            {/* Triggered Alerts */}
            {data.triggered_alerts.length > 0 && (
              <div className="rounded-16 border border-rose-500/30 bg-rose-500/8 p-4 flex flex-col gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-700">
                  Active Triggered Alerts ({data.triggered_alerts.length})
                </span>
                {data.triggered_alerts.map((al) => (
                  <div
                    key={al.rule_id}
                    className="flex items-center justify-between text-xs bg-background-neutral-00 rounded-08 px-3 py-2 border border-rose-500/20"
                  >
                    <span className="font-semibold text-text-05">{al.rule_name}</span>
                    <span className="font-mono text-rose-600">
                      Observed {al.observed} (threshold ≥ {al.threshold})
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Create Alert Rule */}
            <form
              onSubmit={handleCreateRule}
              className="qcore-card-elevated p-4 flex flex-col gap-3"
            >
              <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                Create Alert Rule
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-text-03">Rule Name</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-text-03">Metric</span>
                  <select
                    value={metric}
                    onChange={(e) => setMetric(e.target.value)}
                    className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05 bg-background-neutral-00"
                  >
                    <option value="error_rate_pct">24h Error Rate (%)</option>
                    <option value="budget_pct">Budget Utilization (%)</option>
                    <option value="p95_latency_ms">p95 Latency (ms)</option>
                    <option value="connector_error">Errored Connectors</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-text-03">Threshold (≥)</span>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-text-03">Notify Target</span>
                  <input
                    type="text"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    placeholder="ops@company.com / #alerts"
                    className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05"
                  />
                </label>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    icon={SvgPlusCircle}
                    size="sm"
                    disabled={saving}
                  >
                    {saving ? "Adding..." : "Create Rule"}
                  </Button>
                </div>
              </div>
            </form>

            {/* Rules List */}
            <div className="qcore-card-elevated overflow-hidden">
              <div className="px-4 py-3 border-b border-border-01">
                <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                  Configured Rules ({data.rules.length})
                </h3>
              </div>
              {data.rules.length === 0 ? (
                <p className="p-5 text-xs text-text-03">
                  No alert rules configured yet.
                </p>
              ) : (
                <div className="divide-y divide-border-01/60">
                  {data.rules.map((r) => (
                    <div
                      key={r.id}
                      className="p-4 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-text-05">{r.name}</div>
                        <div className="text-text-03 mt-0.5">
                          {METRIC_LABELS[r.metric] ?? r.metric} ≥ {r.threshold} ·{" "}
                          {r.target || "In-App Banner"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggle(r.id)}
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer",
                            r.enabled
                              ? "bg-[#0B875B]/12 text-[#0B875B]"
                              : "bg-background-tint-02 text-text-03"
                          )}
                        >
                          {r.enabled ? "Active" : "Paused"}
                        </button>
                        <Button
                          icon={SvgTrash}
                          prominence="tertiary"
                          size="sm"
                          onClick={() => void handleDelete(r.id)}
                        />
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
