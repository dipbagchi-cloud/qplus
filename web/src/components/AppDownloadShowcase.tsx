"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Download, ExternalLink, Monitor, Smartphone } from "lucide-react";
import { useUser } from "@/providers/UserProvider";
import { getUserDisplayName } from "@/lib/users/svc";
import { cn } from "@opal/utils";

type PlatformId = "windows" | "android" | "ios";

interface DownloadStatusResponse {
  windows: {
    directExe: boolean;
    directMsi: boolean;
    exeSizeBytes: number | null;
    msiSizeBytes: number | null;
  };
  android: { directApk: boolean };
  ios: { directIpa: boolean };
}

function formatMb(bytes: number | null | undefined): string | null {
  if (!bytes || bytes <= 0) return null;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function WindowsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M3 4.5L11.2 3.3V11.3H3V4.5ZM12.3 3.1L21 1.8V11.3H12.3V3.1ZM3 12.4H11.2V20.5L3 19.3V12.4ZM12.3 12.4H21V22L12.3 20.7V12.4Z" />
    </svg>
  );
}

function AndroidIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M17.6 9.48L19.44 6.3C19.54 6.12 19.48 5.89 19.3 5.79C19.12 5.68 18.89 5.75 18.79 5.93L16.92 9.16C15.46 8.5 13.79 8.12 12 8.12C10.21 8.12 8.54 8.5 7.08 9.16L5.21 5.93C5.11 5.75 4.88 5.68 4.7 5.79C4.52 5.89 4.46 6.12 4.56 6.3L6.4 9.48C3.88 10.85 2.13 13.38 2 16.36H22C21.87 13.38 20.12 10.85 17.6 9.48ZM8.5 13.75C7.95 13.75 7.5 13.3 7.5 12.75C7.5 12.2 7.95 11.75 8.5 11.75C9.05 11.75 9.5 12.2 9.5 12.75C9.5 13.3 9.05 13.75 8.5 13.75ZM15.5 13.75C14.95 13.75 14.5 13.3 14.5 12.75C14.5 12.2 14.95 11.75 15.5 11.75C16.05 11.75 16.5 12.2 16.5 12.75C16.5 13.3 16.05 13.75 15.5 13.75Z" />
    </svg>
  );
}

function AppleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M16.37 12.73C16.35 10.42 18.25 9.31 18.34 9.26C17.26 7.68 15.58 7.46 14.99 7.39C13.58 7.24 12.21 8.23 11.49 8.23C10.76 8.23 9.65 7.41 8.46 7.43C6.92 7.45 5.49 8.33 4.71 9.7C3.09 12.51 4.3 16.65 5.86 18.92C6.63 20.03 7.54 21.27 8.73 21.22C9.89 21.17 10.33 20.47 11.73 20.47C13.12 20.47 13.53 21.22 14.74 21.19C15.99 21.17 16.77 20.07 17.52 18.96C18.41 17.67 18.77 16.41 18.79 16.34C18.76 16.33 16.39 15.42 16.37 12.73ZM14.08 5.93C14.71 5.16 15.14 4.1 15.02 3.03C14.11 3.07 12.99 3.64 12.34 4.4C11.77 5.06 11.27 6.14 11.4 7.18C12.42 7.26 13.45 6.69 14.08 5.93Z" />
    </svg>
  );
}

function QCoreEmblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <path
        d="M15.95 3.35C16.55 2.94 17.26 2.72 17.99 2.72H31.25C32.16 2.72 32.53 3.88 31.78 4.4L19.82 12.75H5.48C4.57 12.75 4.2 11.59 4.95 11.07L15.95 3.35Z"
        fill="currentColor"
      />
      <path
        d="M18.42 14.22H31.25C32.16 14.22 32.53 15.38 31.78 15.9L19.82 24.25H5.48C4.57 24.25 4.2 23.09 4.95 22.57L16.82 14.28C17.29 14.24 17.85 14.22 18.42 14.22Z"
        fill="#343CED"
      />
      <path
        d="M18.42 25.72H27.15C28.04 25.72 28.4 26.86 27.67 27.38L18.18 34.04C17.6 34.45 16.9 34.67 16.18 34.67H5.48C4.57 34.67 4.2 33.51 4.95 32.99L16.75 24.75C17.23 25.38 17.79 25.72 18.42 25.72Z"
        fill="currentColor"
      />
      <path
        d="M30.5 27.2V33.2M27.5 30.2H33.5"
        stroke="#343CED"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function AppDownloadShowcase({
  isOverlay = true,
}: {
  isOverlay?: boolean;
}) {
  const router = useRouter();
  const { user } = useUser();
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId>("windows");
  const [serverOrigin, setServerOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<DownloadStatusResponse | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setServerOrigin(window.location.origin);
      const ua = window.navigator.userAgent.toLowerCase();
      if (ua.includes("android")) {
        setSelectedPlatform("android");
      } else if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ipod")) {
        setSelectedPlatform("ios");
      } else {
        setSelectedPlatform("windows");
      }
    }

    fetch("/api/downloads/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DownloadStatusResponse | null) => {
        if (data) setStatus(data);
      })
      .catch(() => {
        // fallback to default labels
      });
  }, []);

  const userInitials = useMemo(() => {
    const name = getUserDisplayName(user)?.trim();
    if (!name || name === "Anonymous") return "Q";
    const parts = name.split(/[\s.@]+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }, [user]);

  const platformDetails = useMemo(() => {
    const exeSize = formatMb(status?.windows.exeSizeBytes);
    const msiSize = formatMb(status?.windows.msiSizeBytes);
    return {
      windows: {
        label: "Windows",
        badge: "Windows 10 / 11 (x64)",
        fileInfo: status?.windows.directExe
          ? `Direct Setup Installer (.exe${exeSize ? ` · ${exeSize}` : ""})`
          : "Tauri Desktop Installer (.exe / .msi)",
        primaryHref: "/api/downloads/windows",
        secondaryHref: status?.windows.directMsi
          ? "/api/downloads/windows?format=msi"
          : null,
        secondaryLabel: msiSize ? `Download MSI (${msiSize})` : "Download MSI",
        cta: "Download for Windows",
        external: false,
      },
      android: {
        label: "Android",
        badge: "Android 10+ (Phone & Tablet)",
        fileInfo: status?.android.directApk
          ? "Direct Android Package (.apk)"
          : "Android APK via GitHub Actions Build",
        primaryHref: "/api/downloads/android",
        secondaryHref: null,
        secondaryLabel: null,
        cta: status?.android.directApk
          ? "Download Android APK"
          : "Get Android APK",
        external: !status?.android.directApk,
      },
      ios: {
        label: "iOS",
        badge: "iOS 16+ (iPhone & iPad)",
        fileInfo: status?.ios.directIpa
          ? "Direct iOS Build / TestFlight"
          : "iOS Archive via GitHub Actions / EAS",
        primaryHref: "/api/downloads/ios",
        secondaryHref: null,
        secondaryLabel: null,
        cta: status?.ios.directIpa ? "Install on iOS" : "Get iOS Build",
        external: !status?.ios.directIpa,
      },
    } satisfies Record<
      PlatformId,
      {
        label: string;
        badge: string;
        fileInfo: string;
        primaryHref: string;
        secondaryHref: string | null;
        secondaryLabel: string | null;
        cta: string;
        external: boolean;
      }
    >;
  }, [status]);

  const active = platformDetails[selectedPlatform];

  const handleCopyServerUrl = async () => {
    if (!serverOrigin || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(serverOrigin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className={cn(
        "flex items-center justify-center p-4 sm:p-6",
        isOverlay
          ? "fixed inset-0 z-50 bg-black/35 dark:bg-black/60 backdrop-blur-[5px]"
          : "min-h-screen w-full bg-[#E5E7EB] dark:bg-[#0B0C12]"
      )}
    >
      <div className="relative w-full max-w-[540px] rounded-[28px] bg-white dark:bg-[#161822] text-[#111827] dark:text-[#FAF9F5] shadow-[0_24px_80px_-16px_rgba(0,0,0,0.28)] border border-black/5 dark:border-white/10 px-6 sm:px-9 py-8 sm:py-9">
        {/* Ambient Pastel Centerpiece (matches Material You / AI Mode card) */}
        <div className="relative mx-auto mb-6 flex h-[170px] w-[250px] items-center justify-center">
          {/* Soft glowing radial halos */}
          <div
            aria-hidden="true"
            className="absolute left-4 top-3 h-28 w-28 rounded-full bg-[#93C5FD]/55 dark:bg-[#343CED]/35 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="absolute bottom-2 right-5 h-28 w-28 rounded-full bg-[#FDBA74]/50 dark:bg-[#F97316]/25 blur-2xl"
          />

          {/* Floating Windows Tile (Top-Left) */}
          <button
            type="button"
            onClick={() => setSelectedPlatform("windows")}
            title="Windows Desktop"
            className={cn(
              "absolute left-6 top-3 flex h-11 w-11 -rotate-6 items-center justify-center rounded-2xl bg-white dark:bg-[#222536] shadow-[0_8px_20px_-6px_rgba(0,0,0,0.18)] ring-1 transition-transform hover:scale-105 cursor-pointer",
              selectedPlatform === "windows"
                ? "ring-[#2563EB] scale-105"
                : "ring-black/5 dark:ring-white/10"
            )}
          >
            <WindowsIcon className="h-5 w-5 text-[#0078D4]" />
          </button>

          {/* Floating Android Tile (Top-Right) */}
          <button
            type="button"
            onClick={() => setSelectedPlatform("android")}
            title="Android App"
            className={cn(
              "absolute right-7 top-4 flex h-11 w-11 rotate-[10deg] items-center justify-center rounded-[14px] bg-white dark:bg-[#222536] shadow-[0_8px_20px_-6px_rgba(0,0,0,0.18)] ring-1 transition-transform hover:scale-105 cursor-pointer",
              selectedPlatform === "android"
                ? "ring-[#2563EB] scale-105"
                : "ring-black/5 dark:ring-white/10"
            )}
          >
            <AndroidIcon className="h-6 w-6 text-[#16A34A] dark:text-[#4ADE80]" />
          </button>

          {/* Center User / Q.core Circle */}
          <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-[#EA580C] text-white shadow-[0_12px_28px_-8px_rgba(234,88,12,0.55)] ring-4 ring-white/85 dark:ring-[#161822]">
            <span className="text-[22px] font-medium tracking-tight">
              {userInitials}
            </span>
          </div>

          {/* Floating iOS / Apple Tile (Bottom-Left) */}
          <button
            type="button"
            onClick={() => setSelectedPlatform("ios")}
            title="iOS & iPadOS App"
            className={cn(
              "absolute bottom-4 left-4 flex h-12 w-12 -rotate-[10deg] items-center justify-center rounded-[18px] bg-white dark:bg-[#222536] shadow-[0_8px_20px_-6px_rgba(0,0,0,0.18)] ring-1 transition-transform hover:scale-105 cursor-pointer",
              selectedPlatform === "ios"
                ? "ring-[#2563EB] scale-105"
                : "ring-black/5 dark:ring-white/10"
            )}
          >
            <AppleIcon className="h-6 w-6 text-[#141414] dark:text-[#FAF9F5]" />
          </button>

          {/* Floating Q.core Sync Tile (Bottom-Right) */}
          <div
            aria-hidden="true"
            className="absolute bottom-5 right-9 flex h-10 w-10 rotate-12 items-center justify-center rounded-xl bg-white dark:bg-[#222536] shadow-[0_8px_20px_-6px_rgba(0,0,0,0.18)] ring-1 ring-black/5 dark:ring-white/10"
          >
            <QCoreEmblem className="h-5 w-5 text-[#141414] dark:text-[#FAF9F5]" />
          </div>
        </div>

        {/* Title & Copy */}
        <h1 className="text-center text-[23px] sm:text-[25px] font-semibold tracking-[-0.02em] text-[#111827] dark:text-[#FAF9F5]">
          Take Q.core Everywhere
        </h1>
        <p className="mt-2.5 text-center text-[13.5px] sm:text-[14px] leading-relaxed text-[#4B5563] dark:text-[#D1D5DB]">
          Install the native Q.core experience on{" "}
          <span className="font-medium text-[#111827] dark:text-white">
            Windows, Android, and iOS
          </span>
          , connected seamlessly to your workspace.{" "}
          <span className="font-semibold text-[#111827] dark:text-white">
            You&apos;re in control and can connect any server anytime.
          </span>
        </p>

        {/* Segmented Platform Switcher */}
        <div className="mt-6 grid grid-cols-3 gap-1.5 rounded-full bg-[#F3F4F6] dark:bg-[#1F2230] p-1">
          {(["windows", "android", "ios"] as PlatformId[]).map((id) => {
            const item = platformDetails[id];
            const isSelected = selectedPlatform === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedPlatform(id)}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-[12.5px] font-medium transition-all cursor-pointer",
                  isSelected
                    ? "bg-white dark:bg-[#2B2F42] text-[#111827] dark:text-white shadow-xs"
                    : "text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white"
                )}
              >
                {id === "windows" ? (
                  <Monitor className="h-3.5 w-3.5" />
                ) : (
                  <Smartphone className="h-3.5 w-3.5" />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Platform Package Summary + Server URL Copy */}
        <div className="mt-4 rounded-2xl border border-black/8 dark:border-white/10 bg-[#F9FAFB] dark:bg-[#1C1F2D] px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[13px] font-semibold text-[#111827] dark:text-white">
                {active.badge}
              </div>
              <div className="text-[12px] text-[#6B7280] dark:text-[#9CA3AF]">
                {active.fileInfo}
              </div>
            </div>
            {active.secondaryHref && active.secondaryLabel ? (
              <a
                href={active.secondaryHref}
                className="text-[11.5px] font-medium text-[#2563EB] dark:text-[#8B94FF] hover:underline whitespace-nowrap"
              >
                {active.secondaryLabel}
              </a>
            ) : null}
          </div>

          {serverOrigin ? (
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/6 dark:border-white/10 pt-2.5">
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF] block">
                  Your Q.core server URL (paste on first launch)
                </span>
                <span className="text-[12px] font-mono text-[#111827] dark:text-[#E5E7EB] truncate block">
                  {serverOrigin}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyServerUrl()}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-black/10 dark:border-white/15 bg-white dark:bg-[#262A3C] px-2.5 py-1 text-[11.5px] font-medium text-[#374151] dark:text-[#E5E7EB] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-[#16A34A]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          ) : null}
        </div>

        {/* Bottom 2-Button Action Row (matches screenshot pill layout) */}
        <div className="mt-6 flex flex-col-reverse sm:flex-row items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/app")}
            className="w-full sm:flex-1 rounded-full border border-[#D1D5DB] dark:border-white/20 bg-white dark:bg-transparent px-5 py-2.5 text-[13.5px] font-medium text-[#2563EB] dark:text-[#8B94FF] hover:bg-[#F3F4F6] dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            Continue in browser
          </button>

          <a
            href={active.primaryHref}
            target={active.external ? "_blank" : undefined}
            rel={active.external ? "noopener noreferrer" : undefined}
            className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] px-5 py-2.5 text-[13.5px] font-medium text-white shadow-sm transition-colors"
          >
            {active.external ? (
              <ExternalLink className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{active.cta}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
