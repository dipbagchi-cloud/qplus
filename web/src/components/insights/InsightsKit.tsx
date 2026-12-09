"use client";

import React from "react";
import { cn } from "@opal/utils";

export function formatCompactNumber(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K`;
  return val.toLocaleString();
}

export function formatCurrency(usd: number): string {
  if (usd >= 100) return `$${usd.toFixed(2)}`;
  if (usd >= 1) return `$${usd.toFixed(2)}`;
  if (usd > 0) return `$${usd.toFixed(3)}`;
  return "$0.00";
}

export function KpiSparkCard({
  label,
  value,
  subtitle,
  deltaPct,
  days,
  sparklineValues,
  accentColor = "#343CED",
  topBorderColor,
  hint,
}: {
  label: string;
  value: string;
  subtitle: string;
  deltaPct?: number | null;
  days?: number;
  sparklineValues: number[];
  accentColor?: string;
  topBorderColor?: string;
  hint?: string;
}) {
  const maxVal = Math.max(1, ...sparklineValues);
  const w = 140;
  const h = 36;
  const pts =
    sparklineValues.length > 1
      ? sparklineValues.map((v, idx) => {
          const x = (idx / (sparklineValues.length - 1)) * w;
          const y = h - 4 - (v / maxVal) * (h - 8);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
      : [`0,${h - 4}`, `${w},${h - 4}`];
  const areaPath = `M 0,${h} L ${pts.join(" L ")} L ${w},${h} Z`;
  const linePath = `M ${pts.join(" L ")}`;

  const deltaPositive = deltaPct != null && deltaPct >= 0;

  return (
    <div
      className="qcore-card-elevated relative overflow-hidden p-4 flex flex-col justify-between gap-2.5 min-w-0"
      style={
        topBorderColor ? { borderTop: `3px solid ${topBorderColor}` } : undefined
      }
    >
      <div className="flex items-start justify-between gap-2 min-w-0">
        <span
          title={hint}
          className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-03 leading-snug"
        >
          {label}
        </span>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="text-2xl font-bold tracking-tight text-text-05 tabular-nums">
            {value}
          </div>
          {deltaPct !== undefined && (
            <div className="mt-0.5 text-[11px] font-medium leading-tight">
              {deltaPct === null ? (
                <span className="text-text-03">No prior {days ?? 30}d baseline</span>
              ) : (
                <span
                  className={cn(
                    deltaPositive
                      ? "text-[#0B875B] dark:text-[#34D399]"
                      : "text-rose-600 dark:text-rose-400"
                  )}
                >
                  {deltaPositive ? "↑" : "↓"} {Math.abs(deltaPct)}% vs prev {days ?? 30}d
                </span>
              )}
            </div>
          )}
          <div className="mt-1 text-[11px] text-text-03 leading-snug">
            {subtitle}
          </div>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="w-full h-8 overflow-visible"
        aria-hidden="true"
      >
        <path d={areaPath} fill={accentColor} fillOpacity={0.12} />
        <path
          d={linePath}
          fill="none"
          stroke={accentColor}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function AreaTrendCard({
  title,
  subtitle,
  points,
  color = "#343CED",
  valueFormatter = formatCompactNumber,
}: {
  title: string;
  subtitle?: string;
  points: { date: string; value: number }[];
  color?: string;
  valueFormatter?: (v: number) => string;
}) {
  const maxVal = Math.max(1, ...points.map((p) => p.value));
  const w = 360;
  const h = 130;
  const padY = 12;
  const pts =
    points.length > 1
      ? points.map((p, idx) => {
          const x = (idx / (points.length - 1)) * w;
          const y = h - padY - (p.value / maxVal) * (h - padY * 2);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
      : [`0,${h - padY}`, `${w},${h - padY}`];

  const areaPath = `M 0,${h - padY} L ${pts.join(" L ")} L ${w},${h - padY} Z`;
  const linePath = `M ${pts.join(" L ")}`;
  const startLabel = points[0]?.date ?? "";
  const endLabel = points[points.length - 1]?.date ?? "";
  const totalOrLatest = points.reduce((acc, p) => acc + p.value, 0);

  return (
    <div className="qcore-card-elevated p-4 flex flex-col gap-3 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
            {title}
          </h3>
          {subtitle && (
            <p className="text-[11px] text-text-03 mt-0.5">{subtitle}</p>
          )}
        </div>
        <span className="text-xs font-mono font-semibold text-text-05 tabular-nums">
          {valueFormatter(totalOrLatest)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-32 overflow-visible"
        role="img"
        aria-label={title}
      >
        {[0.25, 0.5, 0.75].map((ratio) => {
          const y = h - padY - ratio * (h - padY * 2);
          return (
            <line
              key={ratio}
              x1={0}
              x2={w}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity={0.07}
              strokeDasharray="3 3"
            />
          );
        })}
        <path d={areaPath} fill={color} fillOpacity={0.14} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="flex items-center justify-between text-[10px] font-mono text-text-03">
        <span>{startLabel}</span>
        <span>Peak: {valueFormatter(maxVal)}</span>
        <span>{endLabel}</span>
      </div>
    </div>
  );
}

export function RankedBarList({
  title,
  items,
  barColor = "#343CED",
  valueFormatter = formatCompactNumber,
  emptyLabel = "No activity in selected range",
}: {
  title: string;
  items: { label: string; value: number; hint?: string }[];
  barColor?: string;
  valueFormatter?: (v: number) => string;
  emptyLabel?: string;
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <div className="qcore-card-elevated p-4 flex flex-col gap-3 min-w-0">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="text-xs text-text-03 py-4">{emptyLabel}</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.slice(0, 7).map((item) => {
            const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
            return (
              <div key={item.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                <span
                  title={item.hint || item.label}
                  className="col-span-5 truncate font-medium text-text-04"
                >
                  {item.label}
                </span>
                <div className="col-span-4 h-2 rounded-full bg-background-tint-02 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: barColor }}
                  />
                </div>
                <span className="col-span-3 text-right font-mono font-semibold text-text-05 tabular-nums">
                  {valueFormatter(item.value)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const DONUT_PALETTE = [
  "#343CED",
  "#0B875B",
  "#6D28D9",
  "#0284C7",
  "#D97706",
  "#DB2777",
  "#0D9488",
];

export function ModelMixDonut({
  models,
  totalRequests,
}: {
  models: { model: string; requests: number; tokens: number }[];
  totalRequests: number;
}) {
  const sumReq = Math.max(
    1,
    models.reduce((acc, m) => acc + m.requests, 0)
  );
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const segments = React.useMemo(() => {
    const sliced = models.slice(0, 7);
    let acc = 0;
    return sliced.map((m, i) => {
      const seg = (m.requests / sumReq) * circumference;
      const offset = -acc;
      acc += seg;
      return {
        model: m.model,
        dashArray: `${seg} ${circumference - seg}`,
        dashOffset: offset,
        color: DONUT_PALETTE[i % DONUT_PALETTE.length],
      };
    });
  }, [models, sumReq, circumference]);

  return (
    <div className="qcore-card-elevated p-4 flex flex-col gap-3 min-w-0">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
            Model Mix
          </h3>
          <p className="text-[11px] text-text-03">Share of AI requests by model</p>
        </div>
      </div>

      {models.length === 0 ? (
        <p className="text-xs text-text-03 py-4">No model requests recorded yet.</p>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="relative h-28 w-28 shrink-0">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.08}
                strokeWidth="12"
              />
              {segments.map((seg) => (
                <circle
                  key={seg.model}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="12"
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-sm font-bold font-mono text-text-05 tabular-nums">
                {formatCompactNumber(totalRequests)}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-text-03">
                calls
              </span>
            </div>
          </div>

          <div className="flex-1 w-full flex flex-col gap-1.5 min-w-0">
            {models.slice(0, 6).map((m, i) => {
              const pct = ((m.requests / sumReq) * 100).toFixed(1);
              return (
                <div
                  key={m.model}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{
                        backgroundColor: DONUT_PALETTE[i % DONUT_PALETTE.length],
                      }}
                    />
                    <span className="truncate font-medium text-text-04">
                      {m.model}
                    </span>
                  </span>
                  <span className="font-mono font-semibold text-text-05 tabular-nums shrink-0">
                    {pct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function WorkHoursHeatmap({ matrix }: { matrix: number[][] }) {
  const flatMax = Math.max(1, ...matrix.flat());

  return (
    <div className="qcore-card-elevated p-4 flex flex-col gap-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
            When People Use the Assistant
          </h3>
          <p className="text-[11px] text-text-03">
            AI requests by weekday and hour of day (UTC)
          </p>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-text-03">
          <span>Less</span>
          {[0.08, 0.25, 0.5, 0.75, 1].map((op) => (
            <span
              key={op}
              className="h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: `rgba(52, 60, 237, ${op})` }}
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[560px] flex flex-col gap-1">
          <div className="grid grid-cols-[36px_repeat(24,minmax(0,1fr))] gap-1 text-[9px] font-mono text-text-03">
            <span />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className="text-center">
                {h % 3 === 0 ? `${String(h).padStart(2, "0")}` : ""}
              </span>
            ))}
          </div>
          {WEEKDAYS.map((day, dIdx) => (
            <div
              key={day}
              className="grid grid-cols-[36px_repeat(24,minmax(0,1fr))] gap-1 items-center"
            >
              <span className="text-[10px] font-medium text-text-03">{day}</span>
              {(matrix[dIdx] ?? Array(24).fill(0)).map((cnt, hIdx) => {
                const intensity = cnt === 0 ? 0 : Math.max(0.18, cnt / flatMax);
                return (
                  <div
                    key={hIdx}
                    title={`${day} ${String(hIdx).padStart(2, "0")}:00 — ${cnt} requests`}
                    className="h-4 rounded-[3px] border border-border-01/40 transition-colors"
                    style={{
                      backgroundColor:
                        cnt === 0
                          ? "var(--background-tint-01)"
                          : `rgba(52, 60, 237, ${intensity.toFixed(2)})`,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ActivityCalendarHeatmap({
  data,
}: {
  data: { date: string; count: number }[];
}) {
  const [todayIso] = React.useState(() => new Date().toISOString().slice(0, 10));
  const countsMap = new Map(data.map((d) => [d.date, d.count]));
  const maxCnt = Math.max(1, ...data.map((d) => d.count));

  // Build last 364 days (52 weeks x 7 days)
  const anchorMs = Date.parse(`${todayIso}T00:00:00Z`);
  const weeks: { date: string; count: number }[][] = [];
  for (let w = 51; w >= 0; w--) {
    const col: { date: string; count: number }[] = [];
    for (let d = 6; d >= 0; d--) {
      const dt = new Date(anchorMs - (w * 7 + d) * 86_400_000);
      const iso = dt.toISOString().slice(0, 10);
      col.push({ date: iso, count: countsMap.get(iso) ?? 0 });
    }
    weeks.push(col);
  }

  return (
    <div className="qcore-card-elevated p-4 flex flex-col gap-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-text-04">
            Activity Calendar
          </h3>
          <p className="text-[11px] text-text-03">
            Daily prompt volume over the last 12 months
          </p>
        </div>
        <span className="text-[11px] font-mono text-text-03">
          {data.length} active days
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-grid grid-flow-col gap-1">
          {weeks.map((week, wi) => (
            <div key={wi} className="grid grid-rows-7 gap-1">
              {week.map((cell) => {
                const ratio = cell.count === 0 ? 0 : Math.max(0.22, cell.count / maxCnt);
                return (
                  <div
                    key={cell.date}
                    title={`${cell.date}: ${cell.count} requests`}
                    className="h-2.5 w-2.5 rounded-[2px] border border-border-01/40"
                    style={{
                      backgroundColor:
                        cell.count === 0
                          ? "var(--background-tint-01)"
                          : `rgba(52, 60, 237, ${ratio.toFixed(2)})`,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
