"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { Button, InputSwitch, Text } from "@opal/components";
import {
  SvgAlertTriangle,
  SvgCheckCircle,
  SvgNetworkGraph,
  SvgRefreshCw,
} from "@opal/icons";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { toast } from "@opal/layouts";
import { ADMIN_ROUTES } from "@/lib/admin-routes";
import { cn, markdown } from "@opal/utils";

interface KGConfig {
  enabled: boolean;
  vendor: string | null;
  vendor_domains: string[] | null;
  ignore_domains: string[] | null;
  coverage_start: string | null;
}

interface EntityType {
  name: string;
  description: string;
  active: boolean;
  grounded_source_name: string | null;
}

interface SourceStatistics {
  source_name: string;
  last_updated: string;
  entities_count: number;
}

interface SourceAndEntityTypeView {
  source_statistics: Record<string, SourceStatistics>;
  entity_types: Record<string, EntityType[]>;
}

type KGTab = "config" | "entities" | "sources";

function splitCsv(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function KnowledgeGraphAdminPage() {
  const route = ADMIN_ROUTES.KNOWLEDGE_GRAPH;
  const [activeTab, setActiveTab] = useState<KGTab>("config");

  const {
    data: exposed,
    isLoading: exposedLoading,
    error: exposedError,
  } = useSWR<boolean>("/api/admin/kg/exposed", errorHandlingFetcher);

  const {
    data: config,
    isLoading: configLoading,
    mutate: mutateConfig,
  } = useSWR<KGConfig>(
    exposed ? "/api/admin/kg/config" : null,
    errorHandlingFetcher
  );

  const {
    data: entityView,
    isLoading: entitiesLoading,
    mutate: mutateEntities,
  } = useSWR<SourceAndEntityTypeView>(
    exposed && config?.enabled ? "/api/admin/kg/entity-types" : null,
    errorHandlingFetcher
  );

  const [vendor, setVendor] = useState("");
  const [vendorDomains, setVendorDomains] = useState("");
  const [ignoreDomains, setIgnoreDomains] = useState("");
  const [coverageStart, setCoverageStart] = useState("2020-01-01");
  const [savingConfig, setSavingConfig] = useState(false);

  const [draftEntityTypes, setDraftEntityTypes] = useState<
    Record<string, EntityType[]>
  >({});
  const [selectedSourceKey, setSelectedSourceKey] = useState<string | null>(
    null
  );
  const [savingEntities, setSavingEntities] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (!config) return;
    setVendor(config.vendor ?? "");
    setVendorDomains((config.vendor_domains ?? []).join(", "));
    setIgnoreDomains((config.ignore_domains ?? []).join(", "));
    setCoverageStart(
      config.coverage_start ? config.coverage_start.slice(0, 10) : "2020-01-01"
    );
  }, [config]);

  useEffect(() => {
    if (!entityView?.entity_types) return;
    setDraftEntityTypes(entityView.entity_types);
    const keys = Object.keys(entityView.entity_types);
    if (
      keys.length > 0 &&
      (!selectedSourceKey || !entityView.entity_types[selectedSourceKey])
    ) {
      setSelectedSourceKey(keys[0] ?? null);
    }
  }, [entityView, selectedSourceKey]);

  const sourceKeys = useMemo(
    () => Object.keys(draftEntityTypes),
    [draftEntityTypes]
  );

  const totalActiveEntityTypes = useMemo(
    () =>
      Object.values(draftEntityTypes)
        .flat()
        .filter((et) => et.active).length,
    [draftEntityTypes]
  );

  const totalEntityTypes = useMemo(
    () => Object.values(draftEntityTypes).flat().length,
    [draftEntityTypes]
  );

  const sourceStats = useMemo(
    () => Object.values(entityView?.source_statistics ?? {}),
    [entityView]
  );

  const handleEnableKG = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedVendor = vendor.trim();
    const parsedDomains = splitCsv(vendorDomains);
    if (!trimmedVendor || parsedDomains.length === 0 || !coverageStart) {
      toast.error(
        "Vendor name, at least one vendor domain, and coverage start date are required."
      );
      return;
    }

    setSavingConfig(true);
    try {
      const response = await fetch("/api/admin/kg/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendor: trimmedVendor,
          vendor_domains: parsedDomains,
          ignore_domains: splitCsv(ignoreDomains),
          coverage_start: `${coverageStart}T00:00:00Z`,
        }),
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      toast.success("Knowledge Graph configuration saved and enabled.");
      await Promise.all([mutateConfig(), mutateEntities()]);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save KG configuration."
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleDisableKG = async () => {
    setSavingConfig(true);
    try {
      const response = await fetch("/api/admin/kg/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      toast.success("Knowledge Graph disabled.");
      await mutateConfig();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to disable Knowledge Graph."
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleEntityType = (sourceKey: string, index: number) => {
    setDraftEntityTypes((prev) => {
      const list = [...(prev[sourceKey] ?? [])];
      const current = list[index];
      if (!current) return prev;
      list[index] = { ...current, active: !current.active };
      return { ...prev, [sourceKey]: list };
    });
  };

  const handleDescriptionChange = (
    sourceKey: string,
    index: number,
    description: string
  ) => {
    setDraftEntityTypes((prev) => {
      const list = [...(prev[sourceKey] ?? [])];
      const current = list[index];
      if (!current) return prev;
      list[index] = { ...current, description };
      return { ...prev, [sourceKey]: list };
    });
  };

  const handleSaveEntityTypes = async () => {
    const updates = Object.values(draftEntityTypes).flat();
    setSavingEntities(true);
    try {
      const response = await fetch("/api/admin/kg/entity-types", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      toast.success("Entity types updated.");
      await mutateEntities();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update entity types."
      );
    } finally {
      setSavingEntities(false);
    }
  };

  const handleResetKG = async () => {
    setResetting(true);
    try {
      const response = await fetch("/api/admin/kg/reset", {
        method: "PUT",
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      const updated: SourceAndEntityTypeView = await response.json();
      await mutateEntities(updated, false);
      toast.success("Knowledge Graph index reset.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to reset Knowledge Graph."
      );
    } finally {
      setResetting(false);
    }
  };

  return (
    <SettingsLayouts.Root width="lg">
      <SettingsLayouts.Header
        icon={route.icon}
        title={route.title}
        description="Configure Knowledge Graph vendor settings, entity schemas, and source statistics."
        divider
      >
          <div
            role="tablist"
            aria-label="Knowledge Graph sections"
            className="inline-flex items-center rounded-full bg-background-tint-02 border border-border-01 p-1 gap-1"
          >
            {(
              [
                { id: "config", label: "Configuration" },
                { id: "entities", label: "Entity Types" },
                { id: "sources", label: "Source Stats" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer",
                  activeTab === tab.id
                    ? "bg-theme-primary-05 text-text-light-05 shadow-xs"
                    : "text-text-03 hover:text-text-05"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
      </SettingsLayouts.Header>

      <SettingsLayouts.Body>
        <div className="flex flex-col gap-5">
          {/* Runtime capability notice */}
          <div className="flex items-start gap-3 rounded-16 border border-status-info-02 bg-status-info-00 p-4">
            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-12 bg-action-selection-01 text-theme-primary-05">
              <SvgNetworkGraph size={16} className="stroke-current" />
            </span>
            <div className="flex flex-col gap-0.5">
              <Text as="p" font="main-ui-action" color="text-05">
                Admin Schema &amp; Configuration Console
              </Text>
              <Text as="p" font="secondary-body" color="text-03">
                {markdown(
                  "Connected directly to active `/api/admin/kg/*` endpoints. Runtime chat querying via `KnowledgeGraphTool` is currently disabled in the backend."
                )}
              </Text>
            </div>
          </div>

          {exposedLoading ? (
            <div className="qcore-card-elevated p-6">
              <Text as="p" font="main-ui-body" color="text-03">
                Checking Knowledge Graph availability...
              </Text>
            </div>
          ) : exposedError ? (
            <div className="rounded-16 border border-status-error-02 bg-status-error-00 p-5 flex items-center gap-3">
              <SvgAlertTriangle
                size={18}
                className="stroke-status-error-05 shrink-0"
              />
              <Text as="p" font="main-ui-body" color="text-04">
                {markdown(
                  "Unable to reach `/api/admin/kg/exposed`. Ensure your admin session is active."
                )}
              </Text>
            </div>
          ) : exposed === false ? (
            <div className="qcore-card-elevated p-6 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <SvgAlertTriangle
                  size={18}
                  className="stroke-status-warning-05"
                />
                <Text as="p" font="main-ui-action" color="text-05">
                  Knowledge Graph is not exposed for this tenant
                </Text>
              </div>
              <Text as="p" font="secondary-body" color="text-03">
                {markdown(
                  "The backend reports `KG_EXPOSED = false`. Enable exposure in the backend KG configuration before configuring vendor domains or entity types."
                )}
              </Text>
            </div>
          ) : (
            <>
              {/* Summary stats strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="qcore-card-elevated p-4 flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs font-medium text-text-03">
                      KG Status
                    </span>
                    <span className="text-lg font-bold text-text-05">
                      {config?.enabled ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                      config?.enabled
                        ? "bg-status-success-01 text-status-text-success-05"
                        : "bg-background-neutral-02 text-text-03"
                    )}
                  >
                    <SvgCheckCircle size={13} className="stroke-current" />
                    {config?.enabled ? "Active" : "Off"}
                  </span>
                </div>

                <div className="qcore-card-elevated p-4 flex flex-col">
                  <span className="text-xs font-medium text-text-03">
                    Active Entity Types
                  </span>
                  <span className="text-lg font-bold text-text-05">
                    {totalActiveEntityTypes} / {totalEntityTypes}
                  </span>
                </div>

                <div className="qcore-card-elevated p-4 flex flex-col">
                  <span className="text-xs font-medium text-text-03">
                    Tracked Sources
                  </span>
                  <span className="text-lg font-bold text-text-05">
                    {sourceStats.length}
                  </span>
                </div>
              </div>

              {/* Tab 1: Configuration */}
              {activeTab === "config" && (
                <div className="qcore-card-elevated p-6 flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-01 pb-4">
                    <div className="flex flex-col gap-0.5">
                      <Text as="h2" font="heading-section" color="text-05">
                        Vendor &amp; Coverage Settings
                      </Text>
                      <Text as="p" font="secondary-body" color="text-03">
                        Configure your organization identity and domains for
                        entity grounding.
                      </Text>
                    </div>
                    {config?.enabled && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="danger"
                          prominence="secondary"
                          disabled={resetting}
                          icon={SvgRefreshCw}
                          onClick={handleResetKG}
                        >
                          {resetting ? "Resetting..." : "Reset KG Index"}
                        </Button>
                        <Button
                          variant="danger"
                          disabled={savingConfig}
                          onClick={handleDisableKG}
                        >
                          Disable KG
                        </Button>
                      </div>
                    )}
                  </div>

                  {configLoading ? (
                    <Text as="p" font="main-ui-body" color="text-03">
                      Loading configuration...
                    </Text>
                  ) : (
                    <form
                      onSubmit={handleEnableKG}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full items-stretch"
                    >
                      <label className="flex flex-col gap-1.5 w-full">
                        <span className="text-xs font-semibold text-text-04">
                          Vendor Name
                        </span>
                        <input
                          type="text"
                          value={vendor}
                          onChange={(e) => setVendor(e.target.value)}
                          placeholder="e.g. q.core"
                          className="input-normal rounded-08 px-3 py-2 text-sm text-text-05 outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 w-full">
                        <span className="text-xs font-semibold text-text-04">
                          Coverage Start Date
                        </span>
                        <input
                          type="date"
                          value={coverageStart}
                          onChange={(e) => setCoverageStart(e.target.value)}
                          className="input-normal rounded-08 px-3 py-2 text-sm text-text-05 outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 w-full sm:col-span-2">
                        <span className="text-xs font-semibold text-text-04">
                          Vendor Email Domains (comma-separated)
                        </span>
                        <input
                          type="text"
                          value={vendorDomains}
                          onChange={(e) => setVendorDomains(e.target.value)}
                          placeholder="e.g. qcore.ai, qcore.io"
                          className="input-normal rounded-08 px-3 py-2 text-sm text-text-05 outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5 w-full sm:col-span-2">
                        <span className="text-xs font-semibold text-text-04">
                          Ignored Email Domains (comma-separated, optional)
                        </span>
                        <input
                          type="text"
                          value={ignoreDomains}
                          onChange={(e) => setIgnoreDomains(e.target.value)}
                          placeholder="e.g. gmail.com, outlook.com"
                          className="input-normal rounded-08 px-3 py-2 text-sm text-text-05 outline-none"
                        />
                      </label>

                      <div className="sm:col-span-2 flex justify-end pt-2">
                        <Button type="submit" disabled={savingConfig}>
                          {savingConfig
                            ? "Saving..."
                            : config?.enabled
                              ? "Update KG Configuration"
                              : "Enable Knowledge Graph"}
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* Tab 2: Entity Types (Two-Column Split Pattern) */}
              {activeTab === "entities" && (
                <div className="qcore-card-elevated overflow-hidden">
                  {!config?.enabled ? (
                    <div className="p-6">
                      <Text as="p" font="main-ui-body" color="text-03">
                        Enable Knowledge Graph in the Configuration tab first to
                        manage entity types.
                      </Text>
                    </div>
                  ) : entitiesLoading ? (
                    <div className="p-6">
                      <Text as="p" font="main-ui-body" color="text-03">
                        Loading entity types...
                      </Text>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-12 min-h-[340px]">
                      {/* Left source list with royal-blue active bar */}
                      <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-border-01 bg-background-neutral-00">
                        <div className="px-4 py-3 border-b border-border-01">
                          <span className="text-xs font-semibold uppercase tracking-wider text-text-03">
                            Grounded Sources
                          </span>
                        </div>
                        <div className="flex flex-col divide-y divide-border-01">
                          {sourceKeys.map((key) => {
                            const isSelected = selectedSourceKey === key;
                            const count = (draftEntityTypes[key] ?? []).filter(
                              (et) => et.active
                            ).length;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setSelectedSourceKey(key)}
                                className={cn(
                                  "flex items-center justify-between px-4 py-3.5 text-left transition-colors cursor-pointer",
                                  isSelected
                                    ? "bg-background-tint-01 text-theme-primary-05 border-l-[3px] border-l-theme-primary-05 font-semibold"
                                    : "text-text-04 hover:bg-background-tint-01/60"
                                )}
                              >
                                <span className="text-sm capitalize">
                                  {key}
                                </span>
                                <span className="rounded-full bg-action-selection-01 text-theme-primary-05 px-2 py-0.5 text-xs font-semibold">
                                  {count}/{(draftEntityTypes[key] ?? []).length}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Right detail panel */}
                      <div className="md:col-span-8 bg-background-tint-01 p-5 flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-lg font-bold text-text-05 capitalize">
                            {selectedSourceKey ?? "Entity Types"}
                          </h3>
                          <Button
                            disabled={savingEntities}
                            onClick={handleSaveEntityTypes}
                          >
                            {savingEntities ? "Saving..." : "Save Entity Types"}
                          </Button>
                        </div>

                        <div className="flex flex-col gap-3">
                          {(selectedSourceKey
                            ? draftEntityTypes[selectedSourceKey] ?? []
                            : []
                          ).map((entity, idx) => (
                            <div
                              key={entity.name}
                              className="rounded-12 border border-border-01 bg-background-neutral-00 p-4 flex flex-col gap-2"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-sm font-bold text-text-05">
                                  {entity.name}
                                </span>
                                <InputSwitch
                                  checked={entity.active}
                                  onCheckedChange={() =>
                                    selectedSourceKey &&
                                    handleToggleEntityType(
                                      selectedSourceKey,
                                      idx
                                    )
                                  }
                                />
                              </div>
                              <textarea
                                rows={2}
                                value={entity.description}
                                onChange={(e) =>
                                  selectedSourceKey &&
                                  handleDescriptionChange(
                                    selectedSourceKey,
                                    idx,
                                    e.target.value
                                  )
                                }
                                className="input-normal rounded-08 px-3 py-1.5 text-xs text-text-04 outline-none w-full"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Source Statistics */}
              {activeTab === "sources" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {!config?.enabled ? (
                    <div className="qcore-card-elevated p-6 sm:col-span-2 lg:col-span-3">
                      <Text as="p" font="main-ui-body" color="text-03">
                        Enable Knowledge Graph to view per-source entity counts.
                      </Text>
                    </div>
                  ) : sourceStats.length === 0 ? (
                    <div className="qcore-card-elevated p-6 sm:col-span-2 lg:col-span-3">
                      <Text as="p" font="main-ui-body" color="text-03">
                        No indexed entity statistics found yet.
                      </Text>
                    </div>
                  ) : (
                    sourceStats.map((stat) => (
                      <div
                        key={stat.source_name}
                        className="qcore-card-elevated p-5 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-text-05 capitalize">
                            {stat.source_name}
                          </span>
                          <span className="rounded-full bg-action-selection-01 text-theme-primary-05 px-2.5 py-0.5 text-xs font-semibold">
                            {stat.entities_count} entities
                          </span>
                        </div>
                        <span className="text-xs text-text-03">
                          Last updated:{" "}
                          {stat.last_updated
                            ? new Date(stat.last_updated).toLocaleString()
                            : "—"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
