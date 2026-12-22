import { SourceIcon } from "@/components/SourceIcon";
import Link from "next/link";
import type { Route } from "next";
import { SourceMetadata } from "@/lib/search/interfaces";
import React from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@opal/utils";

interface SourceTileProps {
  sourceMetadata: SourceMetadata;
  preSelect?: boolean;
  navigationUrl: string;
  hasExistingSlackCredentials: boolean;
  isConnected?: boolean;
  connectedDocsCount?: number;
}

export default function SourceTile({
  sourceMetadata,
  preSelect,
  navigationUrl,
  hasExistingSlackCredentials,
  isConnected,
  connectedDocsCount,
}: SourceTileProps) {
  const showConnected = Boolean(isConnected || hasExistingSlackCredentials);

  return (
    <Link
      href={navigationUrl as Route}
      className={cn(
        "group relative flex flex-col justify-between rounded-2xl border p-4 cursor-pointer overflow-hidden",
        "bg-white/95 dark:bg-[#141A29]/90 backdrop-blur-sm",
        "border-[#DCE3EE]/90 dark:border-white/10",
        "shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)]",
        "hover:-translate-y-1 hover:shadow-[0_16px_32px_-12px_rgba(66,133,244,0.28)]",
        "hover:border-[#4285F4]/55 dark:hover:border-[#60A5FA]/50",
        "transition-all duration-200 ease-out min-h-[126px]",
        preSelect &&
          "ring-2 ring-[#4285F4]/70 border-[#4285F4] shadow-[0_12px_28px_-10px_rgba(66,133,244,0.35)]"
      )}
    >
      {/* Subtle hover ambient gradient wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-br from-[#4285F4]/[0.06] via-[#9B72CB]/[0.05] to-[#EC4899]/[0.07]"
      />

      {/* Top row: Icon badge + Status / Action pill */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F4F7FC] to-[#E8F0FE] dark:from-white/[0.08] dark:to-white/[0.03] border border-[#E2E8F0]/80 dark:border-white/10 group-hover:scale-110 group-hover:border-[#4285F4]/40 transition-all duration-200">
          <SourceIcon sourceType={sourceMetadata.internalName} iconSize={24} />
        </div>

        <div className="flex items-center gap-1">
          {showConnected ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {connectedDocsCount && connectedDocsCount > 0
                ? `${connectedDocsCount.toLocaleString()}`
                : "Live"}
            </span>
          ) : preSelect ? (
            <span className="rounded-full bg-[#4285F4]/15 border border-[#4285F4]/35 px-2 py-0.5 text-[10px] font-semibold text-[#1A73E8] dark:text-[#93C5FD]">
              ↵ Enter
            </span>
          ) : sourceMetadata.oauthSupported ? (
            <span className="rounded-full bg-[#E8F0FE] dark:bg-[#4285F4]/15 px-2 py-0.5 text-[10px] font-semibold text-[#1967D2] dark:text-[#93C5FD]">
              OAuth
            </span>
          ) : sourceMetadata.federated ? (
            <span className="rounded-full bg-[#F3E8FD] dark:bg-[#9B72CB]/15 px-2 py-0.5 text-[10px] font-semibold text-[#7E22CE] dark:text-[#D8B4FE]">
              Federated
            </span>
          ) : null}

          <ArrowUpRight className="h-4 w-4 text-[#94A3B8] opacity-0 -translate-x-1 translate-y-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:text-[#4285F4] transition-all duration-200" />
        </div>
      </div>

      {/* Bottom row: Title + Category sublabel */}
      <div className="relative z-10 pt-3">
        <div className="text-[13.5px] font-semibold text-[#111827] dark:text-white leading-snug truncate group-hover:text-[#1A73E8] dark:group-hover:text-[#93C5FD] transition-colors">
          {sourceMetadata.displayName}
        </div>
        <div className="mt-0.5 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
          {sourceMetadata.category}
        </div>
      </div>
    </Link>
  );
}
