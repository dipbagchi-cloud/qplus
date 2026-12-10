"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Bot,
  Cable,
  Coins,
  Compass,
  Download,
  Home,
  LayoutGrid,
  Network,
  PlusCircle,
  Settings,
  Shield,
  Sliders,
  UserCircle2,
} from "lucide-react";
import { Popover } from "@opal/components";
import { useUser } from "@/providers/UserProvider";
import { useSettings } from "@/lib/settings/hooks";
import { UserRole } from "@/lib/types";
import { cn } from "@opal/utils";

interface LauncherTile {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  bgClass: string;
  iconClass: string;
}

export default function WorkspaceAppLauncher() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { user } = useUser();
  const settings = useSettings();

  const isAdmin = user?.role === UserRole.ADMIN;
  const isCurator =
    user?.role === UserRole.CURATOR || user?.role === UserRole.GLOBAL_CURATOR;

  const tiles: LauncherTile[] = [
    {
      label: "Notebook",
      href: "/app",
      icon: BookOpen,
      bgClass: "bg-[#ECEEFF] dark:bg-[#23295E]",
      iconClass: "text-[#343CED] dark:text-[#8E96FF]",
    },
    {
      label: "My Persona",
      href: "/app/persona",
      icon: UserCircle2,
      bgClass: "bg-[#F3E8FF] dark:bg-[#331E4D]",
      iconClass: "text-[#6D28D9] dark:text-[#C084FC]",
    },
    {
      label: "Explore Agents",
      href: "/app/agents",
      icon: Compass,
      bgClass: "bg-[#E6FAF0] dark:bg-[#133829]",
      iconClass: "text-[#0B875B] dark:text-[#4ADE80]",
    },
    {
      label: "New Agent",
      href: "/app/agents/create",
      icon: PlusCircle,
      bgClass: "bg-[#D8FD49]/80 dark:bg-[#3A4712]",
      iconClass: "text-[#0A0A0A] dark:text-[#D8FD49]",
    },
    {
      label: "Connectors",
      href: "/app/settings/connectors",
      icon: Cable,
      bgClass: "bg-[#FFF3E0] dark:bg-[#3F2A12]",
      iconClass: "text-[#D97706] dark:text-[#FBBF24]",
    },
    {
      label: "Preferences",
      href: "/app/settings/chat-preferences",
      icon: Sliders,
      bgClass: "bg-[#F3E8FF] dark:bg-[#331E4D]",
      iconClass: "text-[#7C3AED] dark:text-[#C084FC]",
    },
    {
      label: "Settings",
      href: "/app/settings/general",
      icon: Settings,
      bgClass: "bg-[#EFEBE0] dark:bg-[#2A2A35]",
      iconClass: "text-[#242422] dark:text-white/85",
    },
    {
      label: "Token Econ",
      href: "/ai-token-economics",
      icon: Coins,
      bgClass: "bg-[#E0F2FE] dark:bg-[#14354A]",
      iconClass: "text-[#0284C7] dark:text-[#38BDF8]",
    },
    isAdmin
      ? {
          label: "Work Graph",
          href: "/admin/kg",
          icon: Network,
          bgClass: "bg-[#FFE4E6] dark:bg-[#471923]",
          iconClass: "text-[#E11D48] dark:text-[#FB7185]",
        }
      : {
          label: "Security",
          href: "/security",
          icon: Shield,
          bgClass: "bg-[#FFE4E6] dark:bg-[#471923]",
          iconClass: "text-[#E11D48] dark:text-[#FB7185]",
        },
    isAdmin || isCurator
      ? {
          label: isAdmin ? "Admin" : "Curator",
          href: isCurator
            ? "/admin/agents"
            : "/admin/configuration/language-models",
          icon: Bot,
          bgClass: "bg-[#0A0A0A] dark:bg-white",
          iconClass: "text-[#D8FD49] dark:text-[#0A0A0A]",
        }
      : {
          label: "Home",
          href: "/",
          icon: Home,
          bgClass: "bg-[#0A0A0A] dark:bg-white",
          iconClass: "text-[#D8FD49] dark:text-[#0A0A0A]",
        },
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Open workspace apps launcher"
          title="Workspace Apps"
          className={cn(
            "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer",
            open
              ? "bg-[#ECEEFF] text-[#343CED] dark:bg-[#23295E] dark:text-[#D8FD49]"
              : "text-text-03 hover:bg-background-tint-02 hover:text-text-05"
          )}
        >
          <LayoutGrid className="h-4 w-4" />
        </button>
      </Popover.Trigger>

      <Popover.Content align="end" sideOffset={8} width="fit">
        <div className="w-[300px] sm:w-[320px] rounded-20 bg-background-neutral-00 border border-border-01 shadow-[0_24px_60px_-15px_rgba(10,10,10,0.22)] p-4 flex flex-col gap-3">
          {/* Header */}
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-text-05">
                {settings.appName} Apps
              </span>
              <span className="rounded-full bg-[#D8FD49] text-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                {isAdmin ? "Admin" : "Notebook"}
              </span>
            </div>
            <Link
              href="/app/settings/general"
              onClick={() => setOpen(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-background-tint-01 hover:bg-background-tint-02 text-text-03 hover:text-text-05 transition-colors"
              title="Customize workspace"
            >
              <Settings className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* 3x3 App Grid (Gemini Notebook Launcher Pattern) */}
          <div className="grid grid-cols-3 gap-2 rounded-16 bg-background-tint-01/70 border border-border-01 p-2.5">
            {tiles.map((tile) => {
              const Icon = tile.icon;
              const isActive =
                tile.href === "/app"
                  ? pathname === "/app"
                  : pathname.startsWith(tile.href);
              return (
                <Link
                  key={tile.label}
                  href={tile.href as never}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "group flex flex-col items-center justify-center gap-1.5 rounded-12 py-2.5 px-1.5 transition-all",
                    isActive
                      ? "bg-background-neutral-00 shadow-xs ring-1 ring-[#343CED]/40"
                      : "hover:bg-background-neutral-00"
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-10 w-10 items-center justify-center rounded-12 transition-transform group-hover:scale-105",
                      tile.bgClass
                    )}
                  >
                    <Icon className={cn("h-5 w-5", tile.iconClass)} />
                  </span>
                  <span className="text-[11px] font-medium text-text-04 group-hover:text-text-05 truncate max-w-full">
                    {tile.label}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Quick Footer Link */}
          <div className="flex items-center justify-between px-1 pt-0.5 text-[11px] text-text-03">
            <Link
              href={"/app/apps" as never}
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 hover:text-[#343CED] font-medium transition-colors"
            >
              <Download className="h-3 w-3" />
              <span>Desktop &amp; Mobile Apps</span>
            </Link>
            <Link
              href="/platform"
              onClick={() => setOpen(false)}
              className="hover:text-[#343CED] font-medium transition-colors"
            >
              Architecture
            </Link>
          </div>
        </div>
      </Popover.Content>
    </Popover>
  );
}
