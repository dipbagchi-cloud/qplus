"use client";

import React, { useCallback, useRef } from "react";
import { cn } from "@opal/utils";

interface RotaryLeverProps {
  label: string;
  value: number; // 0..10 step 0.5
  onChange: (next: number) => void;
  accentHex: string;
  unitHint?: string;
}

export default function RotaryLever({
  label,
  value,
  onChange,
  accentHex,
  unitHint,
}: RotaryLeverProps) {
  const dragStartY = useRef<number | null>(null);
  const dragStartVal = useRef<number>(value);

  const clampStep = useCallback((raw: number) => {
    const clamped = Math.max(0, Math.min(10, raw));
    return Math.round(clamped * 2) / 2;
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartY.current = e.clientY;
    dragStartVal.current = value;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null) return;
    const dy = dragStartY.current - e.clientY;
    onChange(clampStep(dragStartVal.current + dy / 14));
  };

  const handlePointerUp = () => {
    dragStartY.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      onChange(clampStep(value + 0.5));
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      onChange(clampStep(value - 0.5));
    } else if (e.key === "PageUp") {
      e.preventDefault();
      onChange(clampStep(value + 2));
    } else if (e.key === "PageDown") {
      e.preventDefault();
      onChange(clampStep(value - 2));
    }
  };

  // Arc math: 270deg sweep (-225deg to +45deg)
  const pct = value / 10;
  const r = 24;
  const circumference = 2 * Math.PI * r;
  const arcLen = circumference * 0.75;
  const filledLen = arcLen * pct;
  const angleDeg = -135 + pct * 270;

  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/85 dark:bg-white/[0.04] p-2.5 shadow-2xs select-none">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={10}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        title="Drag up/down or use arrow keys"
        className={cn(
          "relative flex h-16 w-16 items-center justify-center rounded-full cursor-ns-resize outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4]"
        )}
      >
        <svg viewBox="0 0 64 64" className="h-16 w-16">
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke="currentColor"
            className="text-[#E2E8F0] dark:text-white/10"
            strokeWidth="5"
            strokeDasharray={`${arcLen} ${circumference}`}
            strokeLinecap="round"
            transform="rotate(135 32 32)"
          />
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke={accentHex}
            strokeWidth="5"
            strokeDasharray={`${filledLen} ${circumference}`}
            strokeLinecap="round"
            transform="rotate(135 32 32)"
          />
        </svg>

        <div
          className="absolute inset-3 rounded-full bg-gradient-to-b from-white to-[#EEF2F7] dark:from-[#23293A] dark:to-[#161B26] border border-[#DCE3EE] dark:border-white/15 shadow-sm flex items-center justify-center"
          style={{ transform: `rotate(${angleDeg}deg)` }}
        >
          <span
            className="absolute top-1.5 h-2 w-1 rounded-full"
            style={{ backgroundColor: accentHex }}
          />
        </div>

        <span className="pointer-events-none absolute text-[11px] font-bold tabular-nums text-[#1F2937] dark:text-white">
          {value.toFixed(1)}
        </span>
      </div>

      <div className="text-center">
        <div className="text-[11px] font-semibold text-[#1F2937] dark:text-[#E8EAED] leading-tight">
          {label}
        </div>
        {unitHint && (
          <div className="text-[9.5px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">
            {unitHint}
          </div>
        )}
      </div>

      <input
        type="range"
        min={0}
        max={10}
        step={0.5}
        value={value}
        aria-label={`${label} slider`}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1 accent-[#4285F4] cursor-pointer opacity-75 hover:opacity-100"
      />
    </div>
  );
}
