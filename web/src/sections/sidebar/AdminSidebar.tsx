"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { useSettings } from "@/lib/settings/hooks";
import { SidebarLayouts, useSidebarState } from "@opal/layouts";
import { useCustomAnalyticsEnabled } from "@/lib/hooks/useCustomAnalyticsEnabled";
import { useUser } from "@/providers/UserProvider";
import { UserRole } from "@/lib/types";
import { Settings, Tier } from "@/lib/settings/types";
import { tierAtLeast } from "@/lib/tiers";
import { InputTypeIn, SidebarTab, Tooltip } from "@opal/components";
import {
  SvgArrowLeft,
  SvgArrowUpCircle,
  SvgSearch,
} from "@opal/icons";
import {
  useBillingInformation,
  useLicense,
  hasActiveSubscription,
} from "@/lib/billing";
import { ADMIN_ROUTES, sidebarItem } from "@/lib/admin-routes";
import useSWR from "swr";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { NEXT_PUBLIC_CLOUD_ENABLED } from "@/lib/constants";
import useFilter from "@/hooks/useFilter";
import { IconFunctionComponent } from "@opal/types";
import AccountPopover from "@/sections/sidebar/AccountPopover";
import { renderAppLogo } from "@/sections/sidebar/SidebarWrapper";
import { useShowLogoWhenFolded } from "@/lib/sidebar/hooks";
import { cn, markdown } from "@opal/utils";

const SECTIONS = {
  INSIGHTS: "Insights",
  CHAT_SETTINGS: "Chat Settings",
  AGENTS_AND_ACTIONS: "Agents & Actions",
  CONNECTORS_AND_KNOWLEDGE: "Connectors & Knowledge",
  ACCESS_AND_EXTENSIONS: "Access & Extensions",
  WORKSPACE_AND_GOVERNANCE: "Workspace & Governance",
} as const;

type SectionKey = (typeof SECTIONS)[keyof typeof SECTIONS];

const SECTION_ACCENTS: Record<
  string,
  { dot: string; iconTint: string; activeBg: string; activeText: string }
> = {
  [SECTIONS.INSIGHTS]: {
    dot: "bg-[#6D28D9]",
    iconTint: "text-[#6D28D9] dark:text-[#A78BFA]",
    activeBg: "bg-[#6D28D9]/10 dark:bg-[#A78BFA]/15",
    activeText: "text-[#6D28D9] dark:text-[#C4B5FD]",
  },
  [SECTIONS.CHAT_SETTINGS]: {
    dot: "bg-[#343CED]",
    iconTint: "text-[#343CED] dark:text-[#8B94FF]",
    activeBg: "bg-[#343CED]/10 dark:bg-[#8B94FF]/15",
    activeText: "text-[#343CED] dark:text-[#A5ADFF]",
  },
  [SECTIONS.AGENTS_AND_ACTIONS]: {
    dot: "bg-[#6D28D9]",
    iconTint: "text-[#6D28D9] dark:text-[#A78BFA]",
    activeBg: "bg-[#6D28D9]/10 dark:bg-[#A78BFA]/15",
    activeText: "text-[#6D28D9] dark:text-[#C4B5FD]",
  },
  [SECTIONS.CONNECTORS_AND_KNOWLEDGE]: {
    dot: "bg-[#0B875B]",
    iconTint: "text-[#0B875B] dark:text-[#34D399]",
    activeBg: "bg-[#0B875B]/10 dark:bg-[#34D399]/15",
    activeText: "text-[#0B875B] dark:text-[#6EE7B7]",
  },
  [SECTIONS.ACCESS_AND_EXTENSIONS]: {
    dot: "bg-[#B45309]",
    iconTint: "text-[#B45309] dark:text-[#FBBF24]",
    activeBg: "bg-[#B45309]/10 dark:bg-[#FBBF24]/15",
    activeText: "text-[#B45309] dark:text-[#FCD34D]",
  },
  [SECTIONS.WORKSPACE_AND_GOVERNANCE]: {
    dot: "bg-[#0284C7]",
    iconTint: "text-[#0284C7] dark:text-[#38BDF8]",
    activeBg: "bg-[#0284C7]/10 dark:bg-[#38BDF8]/15",
    activeText: "text-[#0284C7] dark:text-[#7DD3FC]",
  },
};

interface SidebarItemEntry {
  section: SectionKey | string;
  name: string;
  icon: IconFunctionComponent;
  link: string;
  error?: boolean;
  disabled?: boolean;
  requiredTier?: Tier;
}

function buildItems(
  isCurator: boolean,
  enableCloud: boolean,
  tier: Tier | undefined,
  settings: Settings | null,
  customAnalyticsEnabled: boolean,
  hasSubscription: boolean,
  hooksEnabled: boolean,
  kgExposed: boolean
): SidebarItemEntry[] {
  const items: SidebarItemEntry[] = [];

  const add = (
    section: SectionKey,
    route: Parameters<typeof sidebarItem>[0]
  ) => {
    items.push({ ...sidebarItem(route), section });
  };

  const addGated = (
    section: SectionKey,
    route: Parameters<typeof sidebarItem>[0],
    requiredTier: Tier,
    extraEnabled = true
  ) => {
    items.push({
      ...sidebarItem(route),
      section,
      disabled: !(tierAtLeast(tier, requiredTier) && extraEnabled),
      requiredTier,
    });
  };

  // 0. Insights (Admin only)
  if (!isCurator) {
    add(SECTIONS.INSIGHTS, ADMIN_ROUTES.INSIGHTS_OVERVIEW);
    add(SECTIONS.INSIGHTS, ADMIN_ROUTES.INSIGHTS_ANALYTICS);
    add(SECTIONS.INSIGHTS, ADMIN_ROUTES.INSIGHTS_SPENDING);
    add(SECTIONS.INSIGHTS, ADMIN_ROUTES.INSIGHTS_ALERTS);
  }

  // 1. Chat Settings (Admin only)
  if (!isCurator) {
    add(SECTIONS.CHAT_SETTINGS, ADMIN_ROUTES.USAGE);
    add(SECTIONS.CHAT_SETTINGS, ADMIN_ROUTES.LLM_MODELS);
    add(SECTIONS.CHAT_SETTINGS, ADMIN_ROUTES.WEB_SEARCH);
    add(SECTIONS.CHAT_SETTINGS, ADMIN_ROUTES.IMAGE_GENERATION);
    add(SECTIONS.CHAT_SETTINGS, ADMIN_ROUTES.VOICE);
    add(SECTIONS.CHAT_SETTINGS, ADMIN_ROUTES.CODE_INTERPRETER);
    add(SECTIONS.CHAT_SETTINGS, ADMIN_ROUTES.CHAT_PREFERENCES);
  }

  // 2. Agents & Actions
  add(SECTIONS.AGENTS_AND_ACTIONS, ADMIN_ROUTES.AGENTS);
  add(SECTIONS.AGENTS_AND_ACTIONS, ADMIN_ROUTES.MCP_ACTIONS);
  add(SECTIONS.AGENTS_AND_ACTIONS, ADMIN_ROUTES.OPENAPI_ACTIONS);
  if (!isCurator) {
    add(SECTIONS.AGENTS_AND_ACTIONS, ADMIN_ROUTES.WORKFLOWS);
  }

  // 3. Connectors & Knowledge
  add(SECTIONS.CONNECTORS_AND_KNOWLEDGE, ADMIN_ROUTES.INDEXING_STATUS);
  add(SECTIONS.CONNECTORS_AND_KNOWLEDGE, ADMIN_ROUTES.ADD_CONNECTOR);
  add(SECTIONS.CONNECTORS_AND_KNOWLEDGE, ADMIN_ROUTES.DOCUMENT_SETS);
  if (!isCurator) {
    items.push({
      ...sidebarItem(ADMIN_ROUTES.INDEX_SETTINGS),
      section: SECTIONS.CONNECTORS_AND_KNOWLEDGE,
      error: settings?.needs_reindexing,
    });
    add(
      SECTIONS.CONNECTORS_AND_KNOWLEDGE,
      ADMIN_ROUTES.DOCUMENT_INDEX_MIGRATION
    );
  }
  if (!isCurator && kgExposed) {
    add(SECTIONS.CONNECTORS_AND_KNOWLEDGE, ADMIN_ROUTES.KNOWLEDGE_GRAPH);
  }
  if (!isCurator) {
    add(SECTIONS.CONNECTORS_AND_KNOWLEDGE, ADMIN_ROUTES.PROJECT_BRAINS);
    add(SECTIONS.CONNECTORS_AND_KNOWLEDGE, ADMIN_ROUTES.USER_BRAINS);
  }

  // 4. Access & Extensions
  if (!isCurator) {
    addGated(SECTIONS.ACCESS_AND_EXTENSIONS, ADMIN_ROUTES.API_KEYS, Tier.BUSINESS);
    addGated(
      SECTIONS.ACCESS_AND_EXTENSIONS,
      ADMIN_ROUTES.HOOKS,
      Tier.ENTERPRISE,
      hooksEnabled
    );
    add(SECTIONS.ACCESS_AND_EXTENSIONS, ADMIN_ROUTES.USERS);
    addGated(SECTIONS.ACCESS_AND_EXTENSIONS, ADMIN_ROUTES.GROUPS, Tier.BUSINESS);
    addGated(SECTIONS.ACCESS_AND_EXTENSIONS, ADMIN_ROUTES.SCIM, Tier.ENTERPRISE);
    add(SECTIONS.ACCESS_AND_EXTENSIONS, ADMIN_ROUTES.SLACK_BOTS);
    add(SECTIONS.ACCESS_AND_EXTENSIONS, ADMIN_ROUTES.DISCORD_BOTS);
  } else if (tierAtLeast(tier, Tier.BUSINESS)) {
    add(SECTIONS.ACCESS_AND_EXTENSIONS, ADMIN_ROUTES.GROUPS);
  }

  // 5. Workspace & Governance
  if (!isCurator) {
    addGated(
      SECTIONS.WORKSPACE_AND_GOVERNANCE,
      ADMIN_ROUTES.TOKEN_RATE_LIMITS,
      Tier.ENTERPRISE
    );
    addGated(
      SECTIONS.WORKSPACE_AND_GOVERNANCE,
      ADMIN_ROUTES.THEME,
      Tier.BUSINESS
    );
    if (
      settings?.query_history_type !== "disabled" &&
      !settings?.hide_query_history_from_admin_panel
    ) {
      addGated(
        SECTIONS.WORKSPACE_AND_GOVERNANCE,
        ADMIN_ROUTES.QUERY_HISTORY,
        Tier.BUSINESS
      );
    }
    if (!enableCloud && customAnalyticsEnabled) {
      addGated(
        SECTIONS.WORKSPACE_AND_GOVERNANCE,
        ADMIN_ROUTES.CUSTOM_ANALYTICS,
        Tier.ENTERPRISE
      );
    }
    add(
      SECTIONS.WORKSPACE_AND_GOVERNANCE,
      ADMIN_ROUTES.SECURITY_HARDENING
    );
    if (hasSubscription) {
      add(SECTIONS.WORKSPACE_AND_GOVERNANCE, ADMIN_ROUTES.BILLING);
    } else {
      items.push({
        section: SECTIONS.WORKSPACE_AND_GOVERNANCE,
        name: "Upgrade Plan",
        icon: SvgArrowUpCircle,
        link: ADMIN_ROUTES.BILLING.path,
      });
    }
  }

  return items;
}

/** Preserve section ordering while grouping consecutive items by section. */
function groupBySection(items: SidebarItemEntry[]) {
  const groups: { section: string; items: SidebarItemEntry[] }[] = [];
  for (const item of items) {
    const existing = groups.find((g) => g.section === item.section);
    if (existing) {
      existing.items.push(item);
    } else {
      groups.push({ section: item.section, items: [item] });
    }
  }
  return groups;
}

export default function AdminSidebar() {
  const { folded, setFolded } = useSidebarState();
  const showLogoWhenFolded = useShowLogoWhenFolded();
  const searchRef = useRef<HTMLInputElement>(null);
  const [focusSearch, setFocusSearch] = useState(false);

  useEffect(() => {
    if (focusSearch && !folded && searchRef.current) {
      searchRef.current.focus();
      setFocusSearch(false);
    }
  }, [focusSearch, folded]);

  const pathname = usePathname();
  const { customAnalyticsEnabled } = useCustomAnalyticsEnabled();
  const { user } = useUser();
  const settings = useSettings();
  const tier = settings?.tier;
  const { data: billingData, isLoading: billingLoading } =
    useBillingInformation();
  const { data: licenseData, isLoading: licenseLoading } = useLicense();
  const isCurator =
    user?.role === UserRole.CURATOR || user?.role === UserRole.GLOBAL_CURATOR;

  const hasSubscriptionOrLicense =
    billingLoading || licenseLoading
      ? true
      : Boolean(
          (billingData && hasActiveSubscription(billingData)) ||
            licenseData?.has_license
        );

  const hooksEnabled =
    tierAtLeast(tier, Tier.ENTERPRISE) && (settings?.hooks_enabled ?? false);

  const { data: kgExposedData } = useSWR<boolean>(
    !isCurator ? "/api/admin/kg/exposed" : null,
    errorHandlingFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false }
  );
  const kgExposed =
    Boolean(kgExposedData) ||
    pathname.startsWith(ADMIN_ROUTES.KNOWLEDGE_GRAPH.path);

  const allItems = buildItems(
    isCurator,
    NEXT_PUBLIC_CLOUD_ENABLED,
    tier,
    settings,
    customAnalyticsEnabled,
    hasSubscriptionOrLicense,
    hooksEnabled,
    kgExposed
  );

  const itemExtractor = useCallback((item: SidebarItemEntry) => item.name, []);
  const { query, setQuery, filtered } = useFilter(allItems, itemExtractor);
  const grouped = groupBySection(filtered);

  return (
    <SidebarLayouts.Root>
      <SidebarLayouts.Header
        logo={renderAppLogo}
        showLogoWhenFolded={showLogoWhenFolded}
      >
        {folded ? (
          <SidebarTab
            icon={SvgSearch}
            folded
            onClick={() => {
              setFolded(false);
              setFocusSearch(true);
            }}
          >
            Search
          </SidebarTab>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between rounded-12 border border-[#E6E3DA] dark:border-border-01 bg-[#F5F3EC] dark:bg-background-tint-01 px-3 py-1.5">
              <span className="text-[11px] font-semibold tracking-wide text-[#141414] dark:text-text-05">
                Admin
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[#343CED] dark:text-[#8B94FF]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#343CED] dark:bg-[#8B94FF]" />
                Console
              </span>
            </div>
            <InputTypeIn
              ref={searchRef}
              variant="internal"
              searchIcon
              placeholder="Search settings..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              clearButton
            />
          </div>
        )}
      </SidebarLayouts.Header>

      <SidebarLayouts.Body scrollKey="admin-sidebar">
        {grouped.map((group) => {
          const accent =
            SECTION_ACCENTS[group.section] ??
            SECTION_ACCENTS[SECTIONS.CHAT_SETTINGS]!;
          return (
            <div key={group.section} className="mb-2">
              {!folded && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-text-03">
                  <span className={cn("h-1.5 w-1.5 rounded-full", accent.dot)} />
                  <span>{group.section}</span>
                </div>
              )}
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isSelected =
                    pathname === item.link ||
                    (item.link !== "/admin/agents" &&
                      pathname.startsWith(`${item.link}/`)) ||
                    (item.link === ADMIN_ROUTES.INDEX_SETTINGS.path &&
                      pathname === ADMIN_ROUTES.INDEX_SETTINGS.path);

                  if (item.disabled) {
                    const tip = markdown(
                      item.requiredTier === Tier.ENTERPRISE
                        ? "Available on the [Enterprise plan](/admin/billing)."
                        : "Available on the [Business or Enterprise plan](/admin/billing)."
                    );
                    return (
                      <Tooltip key={item.link} tooltip={tip} side="right">
                        <div className="flex items-center justify-between gap-2 rounded-12 px-2.5 py-1.5 text-xs text-text-02 opacity-65 cursor-not-allowed">
                          <span className="inline-flex items-center gap-2.5 min-w-0">
                            <Icon size={15} className="shrink-0" />
                            <span className="truncate">{item.name}</span>
                          </span>
                          <span className="rounded-full border border-border-01 bg-background-tint-01 px-1.5 py-0.2 text-[9px] font-semibold uppercase tracking-wide text-text-03 shrink-0">
                            {item.requiredTier === Tier.ENTERPRISE ? "ENT" : "BIZ"}
                          </span>
                        </div>
                      </Tooltip>
                    );
                  }

                  return (
                    <Link
                      key={item.link}
                      href={item.link as Route}
                      scroll={false}
                      className={cn(
                        "group flex items-center justify-between gap-2 rounded-10 px-2.5 py-[7px] text-[13px] leading-[18px] tracking-[-0.006em] transition-all",
                        isSelected
                          ? cn(
                              accent.activeBg,
                              accent.activeText,
                              "font-semibold ring-1 ring-current/20"
                            )
                          : "font-medium text-text-04 hover:bg-[#F3F0E8]/80 dark:hover:bg-background-tint-02 hover:text-text-05"
                      )}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon
                          size={15}
                          className={cn(
                            "shrink-0 transition-colors",
                            isSelected
                              ? accent.activeText
                              : cn("opacity-80 group-hover:opacity-100", accent.iconTint)
                          )}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      {item.error && (
                        <span
                          className="h-2 w-2 rounded-full bg-red-500 shrink-0"
                          title="Action required"
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </SidebarLayouts.Body>

      <SidebarLayouts.Footer>
        {!folded && (
          <div className="border-t border-[#E6E3DA] dark:border-border-01 pt-2 mb-1">
            <Link
              href="/app"
              className="flex items-center gap-2.5 rounded-12 px-2.5 py-2 text-[13px] font-semibold text-[#141414] dark:text-text-05 bg-[#F5F3EC]/80 hover:bg-[#ECE8DD] dark:bg-background-tint-01 dark:hover:bg-background-tint-02 border border-[#E6E3DA] dark:border-border-01 transition-colors"
            >
              <SvgArrowLeft size={15} className="text-[#343CED] dark:text-[#8B94FF] shrink-0" />
              <span>Back to Main App</span>
            </Link>
          </div>
        )}
        {folded && (
          <SidebarTab
            icon={SvgArrowLeft}
            href="/app"
            variant="sidebar-light"
            folded={folded}
          >
            Back to Main App
          </SidebarTab>
        )}
        <AccountPopover folded={folded} />
      </SidebarLayouts.Footer>
    </SidebarLayouts.Root>
  );
}
