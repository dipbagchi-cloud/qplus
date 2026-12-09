"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { Button } from "@opal/components";
import { SvgPlusCircle, SvgTrash, SvgWallet } from "@opal/icons";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { toast } from "@/hooks/useToast";
import { ThreeDotsLoader } from "@/components/Loading";
import { cn } from "@opal/utils";
import { formatCompactNumber, formatCurrency } from "./InsightsKit";
import type { InsightsSpendingResponse } from "./types";

export default function InsightsSpendingView() {
  const { data, isLoading, error, mutate } = useSWR<InsightsSpendingResponse>(
    "/api/admin/insights/spending",
    errorHandlingFetcher
  );

  const [scopeType, setScopeType] = useState("global");
  const [scopeKey, setScopeKey] = useState("global");
  const [scopeLabel, setScopeLabel] = useState("Workspace Monthly Cap");
  const [limitUsd, setLimitUsd] = useState("500");
  const [softPct, setSoftPct] = useState("80");
  const [hardStop, setHardStop] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleCreateCap = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const resp = await fetch("/api/admin/insights/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope_type: scopeType,
          scope_key: scopeKey || scopeType,
          scope_label: scopeLabel || "Budget Cap",
          monthly_limit_usd: Number(limitUsd) || 100,
          soft_threshold_pct: Number(softPct) || 80,
          hard_stop: hardStop,
          enabled: true,
        }),
      });
      if (!resp.ok) throw new Error("Failed");
      toast.success("Budget cap saved");
      await mutate();
    } catch {
      toast.error("Failed to create budget cap");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCap = async (id: string) => {
    try {
      const resp = await fetch(`/api/admin/insights/budgets/${id}`, {
        method: "DELETE",
      });
      if (!resp.ok) throw new Error("Failed");
      toast.success("Budget cap removed");
      await mutate();
    } catch {
      toast.error("Failed to remove budget cap");
    }
  };

  return (
    <SettingsLayouts.Root>
      <SettingsLayouts.Header
        icon={SvgWallet}
        title="Spending & Limits"
        description="Monitor month-to-date AI spend, projected burn rate, budget caps, and token rate limits."
        divider
      />
      <SettingsLayouts.Body>
        {isLoading ? (
          <div className="py-16 flex justify-center">
            <ThreeDotsLoader />
          </div>
        ) : error || !data ? (
          <div className="qcore-card-elevated p-6 text-sm text-rose-600">
            Unable to load spending metrics.
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #D97706" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Month-to-Date Spend
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {formatCurrency(data.mtd_spend_usd)}
                </div>
                <span className="text-[11px] text-text-03">
                  {formatCompactNumber(data.mtd_tokens)} metered tokens
                </span>
              </div>

              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #343CED" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Projected Month-End
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {formatCurrency(data.projected_month_end_usd)}
                </div>
                <span className="text-[11px] text-text-03">
                  Linear run-rate pace
                </span>
              </div>

              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #6D28D9" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Global Budget Cap
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {data.monthly_cap_usd != null
                    ? formatCurrency(data.monthly_cap_usd)
                    : "Uncapped"}
                </div>
                <span className="text-[11px] text-text-03">
                  {data.budget_caps.length} active budget policies
                </span>
              </div>

              <div
                className="qcore-card-elevated p-4"
                style={{ borderTop: "3px solid #0B875B" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03">
                  Token Rate Limits
                </span>
                <div className="text-2xl font-bold font-mono text-text-05 mt-1">
                  {data.token_rate_limits.length}
                </div>
                <Link
                  href={"/admin/token-rate-limits" as Route}
                  className="text-[11px] font-semibold text-[#343CED] hover:underline"
                >
                  Configure Token Rate Limits →
                </Link>
              </div>
            </div>

            {/* Add Budget Cap */}
            <form
              onSubmit={handleCreateCap}
              className="qcore-card-elevated p-4 flex flex-col gap-3"
            >
              <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                Add Monthly Budget Cap
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-text-03">Scope</span>
                  <select
                    value={scopeType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setScopeType(val);
                      if (val === "global") {
                        setScopeKey("global");
                        setScopeLabel("Workspace Monthly Cap");
                      } else {
                        setScopeKey("");
                        setScopeLabel("");
                      }
                    }}
                    className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05 bg-background-neutral-00"
                  >
                    <option value="global">Global Workspace</option>
                    <option value="model">Specific Model</option>
                    <option value="group">Department / Group</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-text-03">Target Key / Name</span>
                  <input
                    type="text"
                    required
                    value={scopeKey}
                    onChange={(e) => {
                      setScopeKey(e.target.value);
                      if (scopeType !== "global") setScopeLabel(e.target.value);
                    }}
                    placeholder={scopeType === "model" ? "e.g. gpt-5" : "global"}
                    className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-text-03">Monthly Limit (USD)</span>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={limitUsd}
                    onChange={(e) => setLimitUsd(e.target.value)}
                    className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-text-03">Warn At (%)</span>
                  <input
                    type="number"
                    min="10"
                    max="100"
                    value={softPct}
                    onChange={(e) => setSoftPct(e.target.value)}
                    className="input-normal rounded-08 px-2.5 py-1.5 text-xs text-text-05"
                  />
                </label>

                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-text-04 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hardStop}
                      onChange={(e) => setHardStop(e.target.checked)}
                    />
                    <span>Hard stop</span>
                  </label>
                  <Button
                    type="submit"
                    icon={SvgPlusCircle}
                    size="sm"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Add Cap"}
                  </Button>
                </div>
              </div>
            </form>

            {/* Budget Caps Table */}
            <div className="qcore-card-elevated overflow-hidden">
              <div className="px-4 py-3 border-b border-border-01">
                <h3 className="text-xs font-bold uppercase tracking-[0.07em] text-text-04">
                  Active Monthly Budget Policies
                </h3>
              </div>
              {data.budget_caps.length === 0 ? (
                <p className="p-5 text-xs text-text-03">
                  No monthly USD budget caps configured yet.
                </p>
              ) : (
                <div className="divide-y divide-border-01/60">
                  {data.budget_caps.map((cap) => {
                    const overWarn = cap.utilization_pct >= cap.soft_threshold_pct;
                    return (
                      <div
                        key={cap.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-text-05">
                              {cap.scope_label}
                            </span>
                            <span className="rounded-full bg-background-tint-02 px-2 py-0.5 text-[10px] font-semibold uppercase text-text-03">
                              {cap.scope_type}
                            </span>
                            {cap.hard_stop && (
                              <span className="rounded-full bg-rose-500/12 text-rose-700 px-2 py-0.5 text-[10px] font-semibold">
                                Hard Stop
                              </span>
                            )}
                          </div>
                          <div className="mt-2 h-2 w-full max-w-md rounded-full bg-background-tint-02 overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                overWarn ? "bg-rose-500" : "bg-[#343CED]"
                              )}
                              style={{
                                width: `${Math.min(100, cap.utilization_pct)}%`,
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-4 shrink-0 text-xs">
                          <div className="text-right">
                            <div className="font-mono font-semibold text-text-05">
                              {formatCurrency(cap.mtd_spend_usd)} /{" "}
                              {formatCurrency(cap.monthly_limit_usd)}
                            </div>
                            <div className="text-[11px] text-text-03">
                              {cap.utilization_pct}% utilized (warn {cap.soft_threshold_pct}%)
                            </div>
                          </div>
                          <Button
                            icon={SvgTrash}
                            prominence="tertiary"
                            size="sm"
                            onClick={() => void handleDeleteCap(cap.id)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
