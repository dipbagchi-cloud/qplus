"use client";

import React from "react";
import Link from "next/link";
import { SvgArrowExchange, SvgExternalLink } from "@opal/icons";
import IndexSettingsPage from "@/refresh-pages/admin/IndexSettingsPage";
import {
  useCurrentSearchSettings,
  useSecondarySearchSettings,
} from "@/lib/indexing/hooks";

/**
 * Dedicated Document Index Migration console surfacing live embedding
 * switchover telemetry above the zero-downtime migration controls.
 */
export default function DocumentIndexMigrationPage() {
  const { data: currentSettings } = useCurrentSearchSettings();
  const { data: secondarySettings } = useSecondarySearchSettings();

  const isMigrating = Boolean(secondarySettings);

  return (
    <div className="flex flex-col gap-4">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 pt-2">
        <div className="rounded-20 border border-[#E6E3DA] dark:border-border-01 bg-[#FAF9F6]/90 dark:bg-background-neutral-00/80 backdrop-blur-md p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-12 bg-[#343CED]/10 text-[#343CED] dark:text-[#8B94FF]">
              <SvgArrowExchange size={18} />
            </span>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-text-05">
                  Document Index Migration
                </h2>
                <span
                  className={
                    isMigrating
                      ? "inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                      : "inline-flex items-center gap-1 rounded-full bg-[#0B875B]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B875B] dark:text-[#4ADE80]"
                  }
                >
                  <span
                    className={
                      isMigrating
                        ? "h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse"
                        : "h-1.5 w-1.5 rounded-full bg-[#0B875B]"
                    }
                  />
                  {isMigrating ? "Migration in Progress" : "Index Synchronized"}
                </span>
              </div>
              <p className="text-xs text-text-03">
                Active embedding index:{" "}
                <span className="font-mono font-medium text-text-05">
                  {currentSettings?.model_name ?? "Loading..."}
                </span>
                {isMigrating && secondarySettings?.model_name && (
                  <>
                    {" "}
                    &rarr; Staged target:{" "}
                    <span className="font-mono font-semibold text-[#343CED] dark:text-[#8B94FF]">
                      {secondarySettings.model_name}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/indexing/status"
              className="inline-flex items-center gap-1.5 rounded-full border border-border-01 bg-background-neutral-00 hover:bg-background-tint-02 px-3.5 py-1.5 text-xs font-semibold text-text-04 transition-colors"
            >
              <span>Connector Status</span>
              <SvgExternalLink size={12} />
            </Link>
            <Link
              href="/admin/configuration/index-settings"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#343CED] hover:bg-[#272EB8] text-white px-3.5 py-1.5 text-xs font-semibold transition-colors"
            >
              <span>Index Settings</span>
            </Link>
          </div>
        </div>
      </div>

      <IndexSettingsPage />
    </div>
  );
}
