"use client";

import React, { useEffect, useState } from "react";
import { SvgOnyxPreloader } from "@opal/logos";
import { cn } from "@opal/utils";

/**
 * Inline 3-block animated logo preloader icon for Qplus+ / q.core.
 */
export function QPlusBlockPreloader({
  size = 40,
  label,
  className,
}: {
  size?: number;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex flex-col items-center justify-center gap-2.5 select-none",
        className
      )}
    >
      <SvgOnyxPreloader size={size} />
      {label && (
        <span className="text-xs font-medium tracking-tight text-text-03">
          {label}
        </span>
      )}
    </div>
  );
}

/**
 * Initial application boot preloader curtain displaying the 3-block animated
 * logo icon, q.core wordmark, and "Powered by arQuon" attribution badge.
 */
export function QPlusPreloaderOverlay() {
  const [fadingOut, setFadingOut] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFadingOut(true), 420);
    const removeTimer = window.setTimeout(() => setHidden(true), 760);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (hidden) return null;

  return (
    <div
      aria-hidden={fadingOut}
      className={cn(
        "fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#FAF9F6] dark:bg-[#0B0C12] transition-opacity duration-300 ease-out pointer-events-none",
        fadingOut ? "opacity-0" : "opacity-100"
      )}
    >
      <div className="flex flex-col items-center gap-4">
        <SvgOnyxPreloader size={52} title="Loading q.core" />
        <div className="flex flex-col items-center gap-1.5">
          <span className="text-lg font-semibold tracking-[-0.04em] text-[#141414] dark:text-[#FAF9F5]">
            q<span className="font-bold text-[#343CED] dark:text-[#8B94FF]">.</span>
            core
          </span>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[#5C5A54] dark:text-white/65">
            <span>Powered by</span>
            <span className="inline-flex items-center rounded-[5px] bg-[#252a39] px-1.5 py-[2px] ring-1 ring-black/10 dark:ring-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/arquon-powered.png"
                alt="arQuon"
                className="h-3.5 w-auto object-contain block"
                draggable={false}
              />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

export default QPlusBlockPreloader;
