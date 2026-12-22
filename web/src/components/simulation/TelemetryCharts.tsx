"use client";

import React from "react";
import { SimPoint } from "./simulationEngine";

interface TelemetryChartsProps {
  history: SimPoint[];
  baseline: SimPoint[];
}

interface ChartConfig {
  title: string;
  currentValue: string;
  accent: string;
  accessor: (p: SimPoint) => number;
  unitSuffix?: string;
}

function buildPolyline(
  points: SimPoint[],
  accessor: (p: SimPoint) => number,
  maxVal: number,
  minVal: number
): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const val = accessor(points[0]!);
    const y = 78 - ((val - minVal) / Math.max(1e-6, maxVal - minVal)) * 66;
    return `8,${y.toFixed(1)} 252,${y.toFixed(1)}`;
  }
  return points
    .map((pt, idx) => {
      const x = 8 + (idx / (points.length - 1)) * 244;
      const val = accessor(pt);
      const y = 78 - ((val - minVal) / Math.max(1e-6, maxVal - minVal)) * 66;
      return `${x.toFixed(1)},${Math.max(8, Math.min(82, y)).toFixed(1)}`;
    })
    .join(" ");
}

export default function TelemetryCharts({
  history,
  baseline,
}: TelemetryChartsProps) {
  const latest = history[history.length - 1];

  const charts: ChartConfig[] = [
    {
      title: "Knowledge Graph Entities",
      currentValue: latest ? latest.entities.toLocaleString() : "0",
      accent: "#4285F4",
      accessor: (p) => p.entities,
    },
    {
      title: "Answer Quality (%)",
      currentValue: latest ? `${latest.quality.toFixed(1)}%` : "58%",
      accent: "#EC4899",
      accessor: (p) => p.quality,
    },
    {
      title: "Agent Autonomy (%)",
      currentValue: latest ? `${latest.autonomyPct.toFixed(0)}%` : "0%",
      accent: "#34A853",
      accessor: (p) => p.autonomyPct,
    },
    {
      title: "Value Generated ($)",
      currentValue: latest ? `$${latest.valueUsd.toLocaleString()}` : "$0",
      accent: "#9B72CB",
      accessor: (p) => p.valueUsd,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {charts.map((chart) => {
        const allVals = [
          ...history.map(chart.accessor),
          ...baseline.map(chart.accessor),
        ];
        const minVal = Math.min(...allVals, 0);
        const maxVal = Math.max(...allVals, 10);
        const activePoints = buildPolyline(
          history,
          chart.accessor,
          maxVal,
          minVal
        );
        const basePoints = buildPolyline(
          baseline,
          chart.accessor,
          maxVal,
          minVal
        );

        return (
          <div
            key={chart.title}
            className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/90 dark:bg-white/[0.04] p-3 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-semibold text-[#444746] dark:text-[#C4C7C5]">
                {chart.title}
              </span>
              <span
                className="text-sm font-bold tabular-nums"
                style={{ color: chart.accent }}
              >
                {chart.currentValue}
              </span>
            </div>
            <svg viewBox="0 0 260 88" className="w-full h-20 overflow-visible">
              <line
                x1="8"
                y1="78"
                x2="252"
                y2="78"
                stroke="currentColor"
                className="text-[#E2E8F0] dark:text-white/10"
                strokeWidth="1"
              />
              {basePoints && (
                <polyline
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  opacity={0.7}
                  points={basePoints}
                />
              )}
              {activePoints && (
                <polyline
                  fill="none"
                  stroke={chart.accent}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={activePoints}
                />
              )}
            </svg>
            {baseline.length > 0 && (
              <div className="text-[9.5px] text-[#5F6368] dark:text-[#9AA0A6] flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span
                    className="h-0.5 w-3 inline-block rounded"
                    style={{ backgroundColor: chart.accent }}
                  />
                  Current
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-0.5 w-3 inline-block border-t border-dashed border-[#94A3B8]" />
                  Prior run
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
