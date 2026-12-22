"use client";

import { SettingsLayouts } from "@opal/layouts";
import { SourceCategory, SourceMetadata } from "@/lib/search/interfaces";
import { listSourceMetadata } from "@/lib/sources";
import { Tooltip } from "@opal/components";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  Activity,
  Cable,
  CheckCircle2,
  KeyRound,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  useBasicConnectorStatus,
  useConnectorIndexingStatusWithPagination,
  useFederatedConnectors,
} from "@/lib/hooks";
import {
  FederatedConnectorDetail,
  federatedSourceToRegularSource,
  ValidSources,
} from "@/lib/types";
import useSWR from "swr";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { buildSimilarCredentialInfoURL } from "@/app/admin/connector/[ccPairId]/lib";
import { Credential } from "@/lib/connectors/credentials";
import { useSettings } from "@/lib/settings/hooks";
import SourceTile from "@/components/SourceTile";
import Text from "@/refresh-components/texts/Text";
import { ADMIN_ROUTES } from "@/lib/admin-routes";
import { cn } from "@opal/utils";

const route = ADMIN_ROUTES.ADD_CONNECTOR;

type CategoryFilter = "ALL" | "POPULAR" | "CONNECTED" | SourceCategory;

function SourceTileTooltipWrapper({
  sourceMetadata,
  preSelect,
  federatedConnectors,
  slackCredentials,
  isConnected,
  connectedDocsCount,
}: {
  sourceMetadata: SourceMetadata;
  preSelect?: boolean;
  federatedConnectors?: FederatedConnectorDetail[];
  slackCredentials?: Credential<any>[];
  isConnected?: boolean;
  connectedDocsCount?: number;
}) {
  const existingFederatedConnector = useMemo(() => {
    if (!sourceMetadata.federated || !federatedConnectors) {
      return null;
    }
    return federatedConnectors.find(
      (connector) =>
        federatedSourceToRegularSource(connector.source) ===
        sourceMetadata.internalName
    );
  }, [sourceMetadata, federatedConnectors]);

  const isSlackTile = sourceMetadata.internalName === ValidSources.Slack;
  const hasExistingSlackCredentials = useMemo(() => {
    return Boolean(isSlackTile && slackCredentials && slackCredentials.length > 0);
  }, [isSlackTile, slackCredentials]);

  const navigationUrl = useMemo(() => {
    if (existingFederatedConnector) {
      return `/admin/federated/${existingFederatedConnector.id}`;
    }
    return sourceMetadata.adminUrl;
  }, [existingFederatedConnector, sourceMetadata]);

  const shouldHideTooltip =
    !existingFederatedConnector && !hasExistingSlackCredentials;

  if (shouldHideTooltip) {
    return (
      <SourceTile
        sourceMetadata={sourceMetadata}
        preSelect={preSelect}
        navigationUrl={navigationUrl}
        hasExistingSlackCredentials={hasExistingSlackCredentials}
        isConnected={isConnected}
        connectedDocsCount={connectedDocsCount}
      />
    );
  }

  return (
    <Tooltip
      side="top"
      tooltip={
        existingFederatedConnector ? (
          <Text as="p" textLight05 secondaryBody>
            <strong>Federated connector already configured.</strong> Click to
            edit the existing connector.
          </Text>
        ) : (
          <Text as="p" textLight05 secondaryBody>
            <strong>Existing Slack credentials found.</strong> Click to manage
            your Slack connector.
          </Text>
        )
      }
    >
      <div>
        <SourceTile
          sourceMetadata={sourceMetadata}
          preSelect={preSelect}
          navigationUrl={navigationUrl}
          hasExistingSlackCredentials={hasExistingSlackCredentials}
          isConnected={isConnected}
          connectedDocsCount={connectedDocsCount}
        />
      </div>
    </Tooltip>
  );
}

export default function Page() {
  const sources = useMemo(() => listSourceMetadata(), []);

  const [rawSearchTerm, setSearchTerm] = useState("");
  const searchTerm = useDeferredValue(rawSearchTerm);
  const [selectedFilter, setSelectedFilter] = useState<CategoryFilter>("ALL");
  const [oauthOnly, setOauthOnly] = useState(false);

  const { data: federatedConnectors } = useFederatedConnectors();
  const { data: basicConnectorStatus } = useBasicConnectorStatus(true);
  const { data: indexingGroups } = useConnectorIndexingStatusWithPagination(
    {},
    30000,
    true
  );
  const settings = useSettings();

  const { data: slackCredentials } = useSWR<Credential<any>[]>(
    buildSimilarCredentialInfoURL(ValidSources.Slack),
    errorHandlingFetcher
  );

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchInputRef.current?.focus();
    const onGlobalKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement !== searchInputRef.current &&
        !(document.activeElement instanceof HTMLInputElement) &&
        !(document.activeElement instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, []);

  // Build map of connected sources -> doc count
  const connectedSourceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const pair of basicConnectorStatus ?? []) {
      map.set(pair.source, map.get(pair.source) ?? 0);
    }
    for (const grp of indexingGroups ?? []) {
      map.set(grp.source, grp.summary?.total_docs_indexed ?? 0);
    }
    for (const fed of federatedConnectors ?? []) {
      map.set(
        federatedSourceToRegularSource(fed.source),
        map.get(federatedSourceToRegularSource(fed.source)) ?? 0
      );
    }
    return map;
  }, [basicConnectorStatus, federatedConnectors, indexingGroups]);

  const totalDocsIndexed = useMemo(() => {
    return (indexingGroups ?? []).reduce(
      (sum, grp) => sum + (grp.summary?.total_docs_indexed ?? 0),
      0
    );
  }, [indexingGroups]);

  const visibleSources = useMemo(() => {
    if (settings?.show_extra_connectors === false) {
      return sources.filter((s) => s.category !== SourceCategory.Other);
    }
    return sources;
  }, [sources, settings?.show_extra_connectors]);

  const filterSources = useCallback(
    (list: SourceMetadata[]) => {
      const q = searchTerm.trim().toLowerCase();
      return list.filter((source) => {
        if (oauthOnly && !source.oauthSupported) return false;
        if (
          selectedFilter === "CONNECTED" &&
          !connectedSourceMap.has(source.internalName)
        ) {
          return false;
        }
        if (selectedFilter === "POPULAR" && !source.isPopular) {
          return false;
        }
        if (
          selectedFilter !== "ALL" &&
          selectedFilter !== "POPULAR" &&
          selectedFilter !== "CONNECTED" &&
          source.category !== selectedFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          source.displayName.toLowerCase().includes(q) ||
          source.category.toLowerCase().includes(q) ||
          source.internalName.toLowerCase().includes(q) ||
          (source.oauthSupported && "oauth".includes(q))
        );
      });
    },
    [connectedSourceMap, oauthOnly, searchTerm, selectedFilter]
  );

  const filteredAll = useMemo(
    () => filterSources(visibleSources),
    [filterSources, visibleSources]
  );

  const popularSources = useMemo(() => {
    if (selectedFilter !== "ALL" || rawSearchTerm.trim().length > 0 || oauthOnly) {
      return [];
    }
    return visibleSources.filter((s) => s.isPopular);
  }, [oauthOnly, rawSearchTerm, selectedFilter, visibleSources]);

  const categorizedSources = useMemo(() => {
    const categoriesToRender =
      selectedFilter !== "ALL" &&
      selectedFilter !== "POPULAR" &&
      selectedFilter !== "CONNECTED"
        ? [selectedFilter]
        : Object.values(SourceCategory).filter(
            (cat) =>
              !(
                settings?.show_extra_connectors === false &&
                cat === SourceCategory.Other
              )
          );

    return categoriesToRender
      .map((category) => ({
        category,
        items: filteredAll.filter((s) => s.category === category),
      }))
      .filter((group) => group.items.length > 0);
  }, [filteredAll, selectedFilter, settings?.show_extra_connectors]);

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const firstSource =
        categorizedSources[0]?.items[0] ?? popularSources[0] ?? null;
      if (firstSource) {
        const existingFederatedConnector =
          firstSource.federated && federatedConnectors
            ? federatedConnectors.find(
                (connector) =>
                  connector.source === `federated_${firstSource.internalName}`
              )
            : null;
        const url = existingFederatedConnector
          ? `/admin/federated/${existingFederatedConnector.id}`
          : firstSource.adminUrl;
        window.open(url, "_self");
      }
    } else if (e.key === "Escape") {
      setSearchTerm("");
    }
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of visibleSources) {
      counts[s.category] = (counts[s.category] ?? 0) + 1;
    }
    return counts;
  }, [visibleSources]);

  const filterChips: Array<{
    id: CategoryFilter;
    label: string;
    count?: number;
  }> = [
    { id: "ALL", label: "All Sources", count: visibleSources.length },
    {
      id: "POPULAR",
      label: "Popular",
      count: visibleSources.filter((s) => s.isPopular).length,
    },
    {
      id: "CONNECTED",
      label: "Connected",
      count: connectedSourceMap.size,
    },
    ...Object.values(SourceCategory)
      .filter(
        (cat) =>
          !(
            settings?.show_extra_connectors === false &&
            cat === SourceCategory.Other
          )
      )
      .map((cat) => ({
        id: cat as CategoryFilter,
        label: cat,
        count: categoryCounts[cat] ?? 0,
      })),
  ];

  return (
    <SettingsLayouts.Root width="full">
      <SettingsLayouts.Header
        icon={route.icon}
        title={route.title}
        rightChildren={
          <div className="flex items-center gap-2">
            <Link
              href={"/app/simulation" as Route}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE3EE] dark:border-white/15 bg-white/90 dark:bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-[#374151] dark:text-[#E5E7EB] hover:border-[#4285F4]/60 hover:text-[#1A73E8] transition-all"
            >
              <Activity className="h-3.5 w-3.5 text-[#EC4899]" />
              Live Simulation
            </Link>
            <Link
              href="/admin/indexing/status"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4285F4] via-[#6366F1] to-[#9B72CB] px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-all"
            >
              <Cable className="h-3.5 w-3.5" />
              Manage Connectors
            </Link>
          </div>
        }
        divider={false}
      />

      <SettingsLayouts.Body>
        <div className="flex flex-col gap-6 pb-10">
          {/* Modern Hero Banner */}
          <div className="relative overflow-hidden rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-gradient-to-br from-white via-[#F6F9FE] to-[#F3E8FD]/50 dark:from-[#121829] dark:via-[#141D33] dark:to-[#1E1730] p-5 shadow-xs">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#4285F4] via-[#9B72CB] to-[#EC4899]" />
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] dark:bg-[#4285F4]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#1967D2] dark:text-[#93C5FD]">
                  <Sparkles className="h-3 w-3" />
                  Enterprise Knowledge Connectors
                </div>
                <h2 className="text-lg md:text-xl font-bold tracking-tight text-[#111827] dark:text-white">
                  Connect live apps, wikis, tickets &amp; cloud storage
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="rounded-xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/85 dark:bg-white/[0.05] px-3.5 py-2 backdrop-blur-xs">
                  <div className="text-[10.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    Integrations
                  </div>
                  <div className="text-base font-bold tabular-nums text-[#111827] dark:text-white">
                    {visibleSources.length}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/85 dark:bg-white/[0.05] px-3.5 py-2 backdrop-blur-xs">
                  <div className="text-[10.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    Connected Live
                  </div>
                  <div className="flex items-center gap-1 text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    {connectedSourceMap.size}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/85 dark:bg-white/[0.05] px-3.5 py-2 backdrop-blur-xs">
                  <div className="text-[10.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    Docs Indexed
                  </div>
                  <div className="text-base font-bold tabular-nums text-[#4285F4]">
                    {totalDocsIndexed.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Glassmorphic Search + Category Filter Bar */}
          <div className="sticky top-2 z-20 rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white/90 dark:bg-[#111727]/90 backdrop-blur-md p-3.5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)] flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search connectors by name, category, or OAuth… (Press /)"
                  value={rawSearchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleKeyPress}
                  className="w-full h-10 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFD] dark:bg-white/[0.05] pl-10 pr-9 text-sm text-[#111827] dark:text-white placeholder:text-[#64748B] outline-none focus:border-[#4285F4] focus:ring-2 focus:ring-[#4285F4]/20 transition-all"
                />
                {rawSearchTerm && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchTerm("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#64748B] hover:bg-[#E2E8F0] dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setOauthOnly((v) => !v)}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-all cursor-pointer",
                  oauthOnly
                    ? "bg-[#4285F4] border-[#4285F4] text-white shadow-xs"
                    : "bg-[#F8FAFD] dark:bg-white/[0.05] border-[#DCE3EE] dark:border-white/15 text-[#374151] dark:text-[#E5E7EB] hover:border-[#4285F4]/50"
                )}
              >
                <KeyRound className="h-3.5 w-3.5" />
                OAuth Ready
              </button>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {filterChips.map((chip) => {
                const active = selectedFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setSelectedFilter(chip.id)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-all cursor-pointer",
                      active
                        ? "bg-gradient-to-r from-[#4285F4] to-[#9B72CB] border-transparent text-white shadow-xs"
                        : "bg-white dark:bg-white/[0.04] border-[#DCE3EE] dark:border-white/10 text-[#475569] dark:text-[#CBD5E1] hover:border-[#4285F4]/50 hover:text-[#1A73E8]"
                    )}
                  >
                    <span>{chip.label}</span>
                    {typeof chip.count === "number" && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.2 text-[10px] tabular-nums",
                          active
                            ? "bg-white/25 text-white"
                            : "bg-[#F1F5F9] dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8]"
                        )}
                      >
                        {chip.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Popular Section (shown when browsing All cleanly) */}
          {popularSources.length > 0 && (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-gradient-to-r from-[#4285F4] to-[#EC4899]" />
                  <h3 className="text-sm font-bold tracking-tight text-[#111827] dark:text-white">
                    Popular Connectors
                  </h3>
                </div>
                <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Most connected by teams
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
                {popularSources.map((source) => (
                  <SourceTileTooltipWrapper
                    preSelect={false}
                    key={`popular-${source.internalName}`}
                    sourceMetadata={source}
                    federatedConnectors={federatedConnectors}
                    slackCredentials={slackCredentials}
                    isConnected={connectedSourceMap.has(source.internalName)}
                    connectedDocsCount={connectedSourceMap.get(
                      source.internalName
                    )}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Categorized Grid Sections */}
          {categorizedSources.length > 0 ? (
            categorizedSources.map(({ category, items }, categoryInd) => (
              <section key={category} className="flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-[#E2E8F0]/80 dark:border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold tracking-tight text-[#111827] dark:text-white">
                      {category}
                    </h3>
                    <span className="rounded-full bg-[#F1F5F9] dark:bg-white/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#475569] dark:text-[#CBD5E1]">
                      {items.length}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
                  {items.map((source, sourceInd) => (
                    <SourceTileTooltipWrapper
                      preSelect={
                        rawSearchTerm.trim().length > 0 &&
                        categoryInd === 0 &&
                        sourceInd === 0
                      }
                      key={source.internalName}
                      sourceMetadata={source}
                      federatedConnectors={federatedConnectors}
                      slackCredentials={slackCredentials}
                      isConnected={connectedSourceMap.has(source.internalName)}
                      connectedDocsCount={connectedSourceMap.get(
                        source.internalName
                      )}
                    />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-white/15 bg-white/70 dark:bg-white/[0.03] p-10 text-center flex flex-col items-center gap-3">
              <Cable className="h-8 w-8 text-[#94A3B8]" />
              <div className="text-sm font-semibold text-[#111827] dark:text-white">
                No matching connectors found
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedFilter("ALL");
                  setOauthOnly(false);
                }}
                className="rounded-full bg-[#4285F4] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
