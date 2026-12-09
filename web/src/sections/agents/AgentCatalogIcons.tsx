"use client";

import React from "react";
import {
  BarChart3,
  Briefcase,
  FileSpreadsheet,
  FileText,
  Globe,
  Video,
} from "lucide-react";
import {
  SvgGithub,
  SvgGmail,
  SvgGoogleCalendar,
  SvgGoogleDrive,
  SvgHubspot,
  SvgJira,
  SvgNotion,
  SvgSharepoint,
  SvgSlack,
  SvgTeams,
} from "@opal/logos";

interface ToolTileMeta {
  label: string;
  bg: string;
  icon: React.ReactNode;
}

const TOOL_TILES: Record<string, ToolTileMeta> = {
  teams: {
    label: "Microsoft Teams",
    bg: "bg-[#4F52B2] text-white",
    icon: <SvgTeams size={14} />,
  },
  meet: {
    label: "Meetings & Calls",
    bg: "bg-[#0B57D0] text-white",
    icon: <Video className="h-3.5 w-3.5" />,
  },
  business_central: {
    label: "Business Central / ERP",
    bg: "bg-[#00829B] text-white",
    icon: <Briefcase className="h-3.5 w-3.5" />,
  },
  sheets: {
    label: "Spreadsheets",
    bg: "bg-[#0F9D58] text-white",
    icon: <FileSpreadsheet className="h-3.5 w-3.5" />,
  },
  sharepoint: {
    label: "SharePoint",
    bg: "bg-[#036C70] text-white",
    icon: <SvgSharepoint size={14} />,
  },
  web: {
    label: "Web Search",
    bg: "bg-[#0284C7] text-white",
    icon: <Globe className="h-3.5 w-3.5" />,
  },
  calendar: {
    label: "Calendar",
    bg: "bg-[#1A73E8] text-white",
    icon: <SvgGoogleCalendar size={14} />,
  },
  google_drive: {
    label: "Google Drive",
    bg: "bg-[#ECFDF5] border border-[#BBF7D0]",
    icon: <SvgGoogleDrive size={14} />,
  },
  docs: {
    label: "Docs",
    bg: "bg-[#2563EB] text-white",
    icon: <FileText className="h-3.5 w-3.5" />,
  },
  hubspot: {
    label: "HubSpot / CRM",
    bg: "bg-[#FF5C35] text-white",
    icon: <SvgHubspot size={14} />,
  },
  jira: {
    label: "Jira / Azure DevOps",
    bg: "bg-[#0052CC] text-white",
    icon: <SvgJira size={14} />,
  },
  notion: {
    label: "Notion / Confluence",
    bg: "bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]",
    icon: <SvgNotion size={14} />,
  },
  gmail: {
    label: "Email / Gmail",
    bg: "bg-[#FEF2F2] border border-[#FECACA]",
    icon: <SvgGmail size={14} />,
  },
  analytics: {
    label: "BI & Analytics",
    bg: "bg-[#4F46E5] text-white",
    icon: <BarChart3 className="h-3.5 w-3.5" />,
  },
  github: {
    label: "GitHub",
    bg: "bg-[#181717] text-white",
    icon: <SvgGithub size={14} />,
  },
  slack: {
    label: "Slack",
    bg: "bg-[#FFFFFF] border border-[#E5E7EB]",
    icon: <SvgSlack size={14} />,
  },
};

export function CatalogToolBadge({
  toolId,
  size = "sm",
  selected = false,
  onClick,
}: {
  toolId: string;
  size?: "sm" | "md";
  selected?: boolean;
  onClick?: () => void;
}) {
  const meta = TOOL_TILES[toolId] ?? {
    label: toolId,
    bg: "bg-[#334155] text-white",
    icon: <Globe className="h-3.5 w-3.5" />,
  };

  const dims = size === "md" ? "h-7 w-7 rounded-lg" : "h-6 w-6 rounded-md";

  const baseClass = `inline-flex items-center justify-center shrink-0 shadow-2xs transition-all ${dims} ${meta.bg} ${
    selected
      ? "ring-2 ring-[#2563EB] ring-offset-2 ring-offset-background scale-105"
      : onClick
        ? "hover:scale-105 cursor-pointer opacity-90 hover:opacity-100"
        : ""
  }`;

  if (onClick) {
    return (
      <button
        type="button"
        title={meta.label}
        aria-label={`Filter by ${meta.label}`}
        aria-pressed={selected}
        onClick={onClick}
        className={baseClass}
      >
        {meta.icon}
      </button>
    );
  }

  return (
    <span title={meta.label} className={baseClass}>
      {meta.icon}
    </span>
  );
}
