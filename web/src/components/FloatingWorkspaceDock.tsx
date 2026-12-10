"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  BookOpen,
  Bot,
  Cable,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Download,
  Network,
  Plus,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { useUser } from "@/providers/UserProvider";
import { UserRole } from "@/lib/types";
import { cn } from "@opal/utils";

const DOCK_HIDDEN_KEY = "qcore_bottom_nav_hidden";
const DOCK_SYNC_EVENT = "qcore-dock-visibility-change";

export default function FloatingWorkspaceDock({
  onToggleStudio,
  studioOpen,
  showStudioToggle = false,
}: {
  onToggleStudio?: () => void;
  studioOpen?: boolean;
  showStudioToggle?: boolean;
}) {
  const pathname = usePathname();
  const { user } = useUser();
  const [expanded, setExpanded] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const readStored = () => {
      try {
        setHidden(window.localStorage.getItem(DOCK_HIDDEN_KEY) === "true");
      } catch {
        // ignore storage access issues
      }
    };
    readStored();
    window.addEventListener(DOCK_SYNC_EVENT, readStored);
    return () => window.removeEventListener(DOCK_SYNC_EVENT, readStored);
  }, []);

  const updateHidden = (nextHidden: boolean) => {
    setHidden(nextHidden);
    if (nextHidden) {
      setExpanded(false);
    }
    try {
      window.localStorage.setItem(
        DOCK_HIDDEN_KEY,
        nextHidden ? "true" : "false"
      );
      window.dispatchEvent(new Event(DOCK_SYNC_EVENT));
    } catch {
      // ignore storage access issues
    }
  };

  const isAdmin = user?.role === UserRole.ADMIN;

  const primaryItems = [
    {
      label: "Notebook",
      href: "/app",
      icon: BookOpen,
      active: pathname === "/app",
    },
    {
      label: "Agents",
      href: "/app/agents",
      icon: Compass,
      active: pathname.startsWith("/app/agents"),
    },
    {
      label: "Connectors",
      href: "/app/settings/connectors",
      icon: Cable,
      active: pathname.startsWith("/app/settings/connectors"),
    },
    {
      label: "Settings",
      href: "/app/settings/general",
      icon: Settings,
      active:
        pathname.startsWith("/app/settings") &&
        !pathname.startsWith("/app/settings/connectors"),
    },
  ];

  const floaterShortcuts = [
    {
      label: "New Agent",
      href: "/app/agents/create",
      icon: Plus,
      badge: "Studio",
    },
    {
      label: "Get Apps",
      href: "/app/apps",
      icon: Download,
      badge: "Win / Mobile",
    },
    {
      label: "Token Economics",
      href: "/ai-token-economics",
      icon: Coins,
      badge: "ROI",
    },
    ...(isAdmin
      ? [
          {
            label: "Knowledge Graph",
            href: "/admin/kg",
            icon: Network,
            badge: "KG",
          },
          {
            label: "Admin Console",
            href: "/admin/configuration/language-models",
            icon: Bot,
            badge: "Admin",
          },
        ]
      : []),
  ];

  return (
    <div
      className={cn(
        "fixed right-4 sm:right-6 z-40 flex flex-col items-end gap-2.5 pointer-events-none",
        showStudioToggle ? "bottom-24 md:bottom-4" : "bottom-4"
      )}
    >
      {/* Expandable Floating Radial-Style Menu */}
      <AnimatePresence>
        {!hidden && expanded && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            className="pointer-events-auto w-60 rounded-20 bg-background-neutral-00/95 backdrop-blur-xl border border-border-01 shadow-[0_20px_50px_-14px_rgba(10,10,10,0.28)] p-2.5 flex flex-col gap-1"
          >
            <div className="px-2.5 py-1 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-03">
                Quick Jump
              </span>
              <span className="h-2 w-2 rounded-full bg-[#343CED] ring-2 ring-[#343CED]/25" />
            </div>
            {floaterShortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href as never}
                  onClick={() => setExpanded(false)}
                  className="flex items-center justify-between gap-2 rounded-12 px-2.5 py-2 text-xs font-semibold text-text-04 hover:bg-[#ECEEFF] hover:text-[#343CED] dark:hover:bg-[#23295E] dark:hover:text-white transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <span className="rounded-full bg-background-tint-02 px-2 py-0.5 text-[10px] font-bold text-text-03">
                    {item.badge}
                  </span>
                </Link>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Floating Pill Dock or Compact Show Handle */}
      <AnimatePresence mode="wait">
        {hidden ? (
          <motion.button
            key="dock-collapsed"
            type="button"
            initial={{ opacity: 0, y: 10, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.92 }}
            transition={{ duration: 0.18 }}
            onClick={() => updateHidden(false)}
            aria-label="Show bottom navigation"
            title="Show bottom navigation"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-background-neutral-00/92 backdrop-blur-xl border border-border-01 shadow-[0_8px_24px_-6px_rgba(10,10,10,0.2)] px-3 py-1.5 text-xs font-semibold text-text-04 hover:text-text-05 hover:bg-background-neutral-00 transition-colors cursor-pointer"
          >
            <ChevronUp className="h-3.5 w-3.5 text-[#343CED] dark:text-[#8E96FF]" />
            <span>Nav</span>
          </motion.button>
        ) : (
          <motion.nav
            key="dock-expanded"
            aria-label="Floating workspace dock"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-auto flex items-center gap-1 rounded-full bg-background-neutral-00/92 backdrop-blur-xl border border-border-01 shadow-[0_14px_40px_-10px_rgba(10,10,10,0.22)] px-2 py-1.5"
          >
            {primaryItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href as never}
                  title={item.label}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all",
                    item.active
                      ? "bg-[#343CED] text-white shadow-xs"
                      : "text-text-03 hover:text-text-05 hover:bg-background-tint-02"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden md:inline">{item.label}</span>
                </Link>
              );
            })}

            {showStudioToggle && onToggleStudio && (
              <button
                type="button"
                onClick={onToggleStudio}
                title="Toggle Notebook Studio & Infographics"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-all cursor-pointer",
                  studioOpen
                    ? "bg-[#141414] text-[#FAF9F6] dark:bg-[#8B94FF] dark:text-[#0B0C12] shadow-xs"
                    : "bg-[#ECEEFF] text-[#343CED] dark:bg-[#23295E] dark:text-[#8E96FF] hover:opacity-90"
                )}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Studio</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label="More workspace shortcuts"
              title="More quick shortcuts"
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer",
                expanded
                  ? "bg-[#141414] text-white dark:bg-white dark:text-[#0A0A0A]"
                  : "bg-background-tint-01 text-text-04 hover:bg-background-tint-02"
              )}
            >
              {expanded ? (
                <X className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => updateHidden(true)}
              aria-label="Hide bottom navigation"
              title="Hide bottom navigation"
              className="inline-flex h-8 w-7 items-center justify-center rounded-full text-text-03 hover:text-text-05 hover:bg-background-tint-02 transition-colors cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  );
}
