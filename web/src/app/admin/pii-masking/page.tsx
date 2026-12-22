"use client";

import React, { useMemo, useState } from "react";
import useSWR from "swr";
import { SettingsLayouts } from "@opal/layouts";
import { ADMIN_ROUTES } from "@/lib/admin-routes";
import { errorHandlingFetcher } from "@/lib/fetcher";
import { toast } from "@/hooks/useToast";
import { cn } from "@opal/utils";
import {
  CheckCircle2,
  FlaskConical,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";

type EntityRegion = "common" | "usa" | "eu" | "custom";
type EntitySource = "builtin" | "custom";

interface PiiEntityDefinition {
  key: string;
  label: string;
  description: string;
  region: EntityRegion;
  source: EntitySource;
  enabled: boolean;
  pattern?: string | null;
}

interface PiiMaskingPolicy {
  mask_external_models: boolean;
  also_mask_local_models: boolean;
  restore_masked_values_in_answers: boolean;
  min_name_length: number;
  never_mask_regexes: string[];
  active_preset: string;
  entities: PiiEntityDefinition[];
}

interface PiiMatchItem {
  entity_key: string;
  label: string;
  original: string;
  placeholder: string;
  start: number;
  end: number;
}

interface PiiTryResponse {
  masked_text: string;
  restored_text: string;
  matches: PiiMatchItem[];
  placeholder_map: Record<string, string>;
}

const REGION_GROUPS: Array<{ id: EntityRegion; title: string }> = [
  { id: "common", title: "Common (US and EU)" },
  { id: "usa", title: "USA" },
  { id: "eu", title: "European Union" },
  { id: "custom", title: "Custom entities" },
];

export default function PiiMaskingAdminPage() {
  const route = ADMIN_ROUTES.PII_MASKING;

  const {
    data: serverPolicy,
    isLoading,
    mutate,
  } = useSWR<PiiMaskingPolicy>("/api/admin/pii-masking", errorHandlingFetcher);

  const [draftPolicy, setDraftPolicy] = useState<PiiMaskingPolicy | null>(null);
  const policy = draftPolicy ?? serverPolicy ?? null;
  const [minNameOverride, setMinNameOverride] = useState<string | null>(null);
  const [neverMaskOverride, setNeverMaskOverride] = useState<string | null>(null);
  const minNameDraft =
    minNameOverride ?? (policy ? String(policy.min_name_length) : "2");
  const neverMaskDraft =
    neverMaskOverride ?? (policy ? policy.never_mask_regexes.join("\n") : "");
  const [saving, setSaving] = useState(false);

  // Custom entity editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingOriginalKey, setEditingOriginalKey] = useState<string | null>(
    null
  );
  const [customLabel, setCustomLabel] = useState("");
  const [customKey, setCustomKey] = useState("");
  const [customRegion, setCustomRegion] = useState<EntityRegion>("eu");
  const [customPattern, setCustomPattern] = useState("");
  const [customDesc, setCustomDesc] = useState("");

  // Live tester state
  const [tryText, setTryText] = useState("");
  const [testing, setTesting] = useState(false);
  const [tryResult, setTryResult] = useState<PiiTryResponse | null>(null);

  const syncSavedPolicy = async (saved: PiiMaskingPolicy) => {
    setDraftPolicy(saved);
    setMinNameOverride(null);
    setNeverMaskOverride(null);
    await mutate(saved, false);
  };

  const persistPolicy = async (
    nextPolicy: PiiMaskingPolicy,
    successMsg?: string
  ) => {
    setSaving(true);
    try {
      const resp = await fetch("/api/admin/pii-masking", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextPolicy),
      });
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => null);
        throw new Error(errBody?.detail || `Failed (${resp.status})`);
      }
      const saved = (await resp.json()) as PiiMaskingPolicy;
      await syncSavedPolicy(saved);
      if (successMsg) toast.success(successMsg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save policy");
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = async (preset: "all" | "us" | "eu" | "minimal" | "off") => {
    if (!policy) return;
    const minimalKeys = new Set([
      "PERSON",
      "EMAIL_ADDRESS",
      "PHONE_NUMBER",
      "CREDIT_CARD",
      "IBAN_CODE",
      "US_SSN",
    ]);

    const updatedEntities = policy.entities.map((ent) => {
      if (preset === "all") return { ...ent, enabled: true };
      if (preset === "off") return { ...ent, enabled: false };
      if (preset === "minimal") {
        return { ...ent, enabled: minimalKeys.has(ent.key) };
      }
      if (preset === "us") {
        return {
          ...ent,
          enabled: ent.region === "usa" || minimalKeys.has(ent.key),
        };
      }
      // eu
      return {
        ...ent,
        enabled: ent.region === "eu" || minimalKeys.has(ent.key),
      };
    });

    await persistPolicy(
      {
        ...policy,
        mask_external_models: preset !== "off",
        active_preset: preset,
        entities: updatedEntities,
      },
      `Applied "${preset.toUpperCase()}" PII preset`
    );
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    try {
      const resp = await fetch("/api/admin/pii-masking/reset", {
        method: "POST",
      });
      if (!resp.ok) throw new Error(`Reset failed (${resp.status})`);
      const saved = (await resp.json()) as PiiMaskingPolicy;
      await syncSavedPolicy(saved);
      toast.success("Restored default PII masking policy");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEntity = async (key: string) => {
    if (!policy) return;
    const updated: PiiMaskingPolicy = {
      ...policy,
      active_preset: "custom",
      entities: policy.entities.map((ent) =>
        ent.key === key ? { ...ent, enabled: !ent.enabled } : ent
      ),
    };
    setDraftPolicy(updated);
    await persistPolicy(updated);
  };

  const openNewCustomModal = () => {
    setEditingOriginalKey(null);
    setCustomLabel("");
    setCustomKey("");
    setCustomRegion("eu");
    setCustomPattern("");
    setCustomDesc("");
    setEditorOpen(true);
  };

  const openEditCustomModal = (ent: PiiEntityDefinition) => {
    setEditingOriginalKey(ent.key);
    setCustomLabel(ent.label);
    setCustomKey(ent.key);
    setCustomRegion(ent.region);
    setCustomPattern(ent.pattern ?? "");
    setCustomDesc(ent.description);
    setEditorOpen(true);
  };

  const handleSaveCustomEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policy) return;
    if (!customLabel.trim() || !customKey.trim() || !customPattern.trim()) {
      toast.error("Name, entity key, and regex pattern are required");
      return;
    }
    try {
      new RegExp(customPattern.trim());
    } catch {
      toast.error("Invalid regular expression syntax");
      return;
    }

    const normalizedKey = customKey
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "_");

    const nextEntity: PiiEntityDefinition = {
      key: normalizedKey,
      label: customLabel.trim(),
      description:
        customDesc.trim() || `Matches custom pattern ${customPattern.trim()}`,
      region: customRegion,
      source: "custom",
      enabled: true,
      pattern: customPattern.trim(),
    };

    const existingFiltered = policy.entities.filter(
      (ent) => ent.key !== (editingOriginalKey ?? normalizedKey)
    );

    const updated: PiiMaskingPolicy = {
      ...policy,
      active_preset: "custom",
      entities: [...existingFiltered, nextEntity],
    };

    await persistPolicy(
      updated,
      editingOriginalKey
        ? `Updated custom entity ${normalizedKey}`
        : `Added custom entity ${normalizedKey}`
    );
    setEditorOpen(false);
  };

  const handleDeleteCustomEntity = async (key: string) => {
    if (!policy) return;
    const updated: PiiMaskingPolicy = {
      ...policy,
      entities: policy.entities.filter((e) => e.key !== key),
    };
    await persistPolicy(updated, `Deleted custom entity ${key}`);
  };

  const handleRunTryIt = async () => {
    if (!tryText.trim()) {
      toast.info("Enter sample text to test masking");
      return;
    }
    setTesting(true);
    try {
      const resp = await fetch("/api/admin/pii-masking/try", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: tryText,
          policy_override: policy,
        }),
      });
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => null);
        throw new Error(errBody?.detail || `Test failed (${resp.status})`);
      }
      const res = (await resp.json()) as PiiTryResponse;
      setTryResult(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Test failed");
    } finally {
      setTesting(false);
    }
  };

  const enabledCount = useMemo(
    () => (policy ? policy.entities.filter((e) => e.enabled).length : 0),
    [policy]
  );

  return (
    <SettingsLayouts.Root width="full">
      <SettingsLayouts.Header
        icon={route.icon}
        title={route.title}
        description="Prevent names, emails, and IDs in prompts sent to a model"
        divider
      />

      <SettingsLayouts.Body>
        {isLoading || !policy ? (
          <div className="py-12 text-center text-sm text-[#64748B]">
            Loading PII masking policy…
          </div>
        ) : (
          <div className="flex flex-col gap-5 pb-12 max-w-5xl">
            {/* ── Card 1: Masking Policy ──────────────────────────────────── */}
            <section className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white dark:bg-[#121827] p-5 shadow-xs flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#111827] dark:text-white">
                  Masking policy
                </h2>
                <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {enabledCount} / {policy.entities.length} entities active
                </span>
              </div>

              {/* Status Banner */}
              <div
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
                  policy.mask_external_models || policy.also_mask_local_models
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200"
                )}
              >
                {policy.mask_external_models || policy.also_mask_local_models ? (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                )}
                <span>
                  <strong className="font-bold">
                    {policy.mask_external_models || policy.also_mask_local_models
                      ? "Enabled"
                      : "Disabled"}
                  </strong>{" "}
                  ·{" "}
                  {policy.also_mask_local_models
                    ? "Masking applies to both external cloud and local models."
                    : policy.mask_external_models
                      ? "Masking is on for external models and the chosen types use placeholders."
                      : "Prompt PII masking is currently turned off."}
                </span>
              </div>

              <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                Before a message is sent to an external model, the gateway
                replaces the checked entity types with reversible placeholders
                like <code className="font-mono font-semibold">&lt;PERSON_1&gt;</code>{" "}
                or{" "}
                <code className="font-mono font-semibold">
                  &lt;EMAIL_ADDRESS_1&gt;
                </code>
                . Local models stay on-premise unless enabled below. Changes take
                effect on the next prompt without restarting containers.
              </p>

              {/* Policy Checkboxes */}
              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111827] dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policy.mask_external_models}
                    disabled={saving}
                    onChange={(e) =>
                      void persistPolicy(
                        { ...policy, mask_external_models: e.target.checked },
                        "Updated external model masking"
                      )
                    }
                    className="h-4 w-4 accent-[#1A73E8] rounded cursor-pointer"
                  />
                  Mask PII on external models
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111827] dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policy.also_mask_local_models}
                    disabled={saving}
                    onChange={(e) =>
                      void persistPolicy(
                        { ...policy, also_mask_local_models: e.target.checked },
                        "Updated local model masking"
                      )
                    }
                    className="h-4 w-4 accent-[#1A73E8] rounded cursor-pointer"
                  />
                  Also mask local models
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111827] dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policy.restore_masked_values_in_answers}
                    disabled={saving}
                    onChange={(e) =>
                      void persistPolicy(
                        {
                          ...policy,
                          restore_masked_values_in_answers: e.target.checked,
                        },
                        "Updated answer restoration setting"
                      )
                    }
                    className="h-4 w-4 accent-[#1A73E8] rounded cursor-pointer"
                  />
                  Restore masked values in answers
                </label>
              </div>

              {/* Minimum Name Length */}
              <div className="pt-2 border-t border-[#E5E7EB]/80 dark:border-white/10 flex flex-col gap-1.5">
                <label
                  htmlFor="min-name-len"
                  className="text-xs font-semibold text-[#111827] dark:text-white"
                >
                  Minimum name length
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    id="min-name-len"
                    type="number"
                    min={1}
                    max={30}
                    value={minNameDraft}
                    onChange={(e) => setMinNameOverride(e.target.value)}
                    className="w-24 h-8 rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFD] dark:bg-white/[0.05] px-2.5 text-xs font-semibold text-[#111827] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      const val = Math.max(
                        1,
                        Math.min(30, Number(minNameDraft) || 2)
                      );
                      void persistPolicy(
                        { ...policy, min_name_length: val },
                        `Saved minimum name length (${val})`
                      );
                    }}
                    className="rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-[#111827] dark:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/10 cursor-pointer"
                  >
                    Save
                  </button>
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Words shorter than this threshold are skipped when masking
                    person names (recommended: 2–4).
                  </span>
                </div>
              </div>

              {/* Never Mask Regexes */}
              <div className="pt-2 border-t border-[#E5E7EB]/80 dark:border-white/10 flex flex-col gap-2">
                <label
                  htmlFor="never-mask-regex"
                  className="text-xs font-semibold text-[#111827] dark:text-white"
                >
                  Never mask ID formats (one regex per line)
                </label>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                  <div className="md:col-span-7 flex flex-col gap-2">
                    <textarea
                      id="never-mask-regex"
                      rows={3}
                      value={neverMaskDraft}
                      onChange={(e) => setNeverMaskOverride(e.target.value)}
                      placeholder={"INV-\\d{4,8}\nTICKET-[A-Z0-9-]+\nISO-\\d+"}
                      className="w-full rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFD] dark:bg-white/[0.05] p-2.5 text-xs font-mono text-[#111827] dark:text-white outline-none focus:border-[#4285F4]"
                    />
                    <div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          const lines = neverMaskDraft
                            .split(/\r?\n/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                          for (const line of lines) {
                            try {
                              new RegExp(line);
                            } catch {
                              toast.error(`Invalid regex: ${line}`);
                              return;
                            }
                          }
                          void persistPolicy(
                            { ...policy, never_mask_regexes: lines },
                            "Saved exempt regex rules"
                          );
                        }}
                        className="rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-[#111827] dark:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/10 cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                  <p className="md:col-span-5 text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                    Document IDs such as <code className="font-mono">INV-2026</code>,{" "}
                    <code className="font-mono">SO-849201</code>, or{" "}
                    <code className="font-mono">ISO-9001</code> are safe domain
                    references, not personal data. Add regex exemptions here to
                    preserve exact references across prompts.
                  </p>
                </div>
              </div>

              {/* Presets Row */}
              <div className="pt-2 border-t border-[#E5E7EB]/80 dark:border-white/10 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Preset:
                </span>
                {(
                  [
                    { id: "all", label: "All PII" },
                    { id: "eu", label: "EU" },
                    { id: "us", label: "US" },
                    { id: "minimal", label: "Essential" },
                    { id: "off", label: "Off" },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void applyPreset(preset.id)}
                    className={cn(
                      "rounded-lg px-3 py-1 text-xs font-semibold border transition cursor-pointer",
                      policy.active_preset === preset.id
                        ? "bg-[#1A73E8] border-[#1A73E8] text-white"
                        : "bg-white dark:bg-white/[0.04] border-[#DCE3EE] dark:border-white/15 text-[#374151] dark:text-[#E5E7EB] hover:border-[#4285F4]/60"
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleResetDefaults()}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#DCE3EE] dark:border-white/15 px-3 py-1 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/10 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset defaults
                </button>
              </div>
            </section>

            {/* ── Cards 2–4: Entity Tables by Region ──────────────────────── */}
            {REGION_GROUPS.map((group) => {
              const rows = policy.entities.filter((e) => e.region === group.id);
              if (rows.length === 0) return null;
              return (
                <section
                  key={group.id}
                  className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white dark:bg-[#121827] overflow-hidden shadow-xs"
                >
                  <div className="px-5 py-3.5 border-b border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                      {group.title}
                    </h3>
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {rows.filter((r) => r.enabled).length} / {rows.length}{" "}
                      masked
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E5E7EB]/80 dark:border-white/10 text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] bg-[#F8FAFD] dark:bg-white/[0.02]">
                          <th className="py-2.5 pl-5 pr-3 w-14">Mask</th>
                          <th className="py-2.5 px-3 w-64">Entity</th>
                          <th className="py-2.5 px-3">What it detects</th>
                          <th className="py-2.5 pl-3 pr-5 text-right w-52">
                            Source
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]/70 dark:divide-white/[0.06] text-xs">
                        {rows.map((ent) => (
                          <tr
                            key={ent.key}
                            className="hover:bg-[#F8FAFD]/80 dark:hover:bg-white/[0.02] transition-colors"
                          >
                            <td className="py-2.5 pl-5 pr-3">
                              <input
                                type="checkbox"
                                checked={ent.enabled}
                                aria-label={`Mask ${ent.label}`}
                                onChange={() => void handleToggleEntity(ent.key)}
                                className="h-4 w-4 accent-[#1A73E8] rounded cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-[#111827] dark:text-white">
                                {ent.label}
                              </div>
                              <div className="text-[10.5px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                                {ent.key}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-[#475569] dark:text-[#CBD5E1]">
                              <div>{ent.description}</div>
                              {ent.pattern && (
                                <div className="mt-0.5 text-[10.5px] font-mono text-[#64748B] dark:text-[#94A3B8] truncate max-w-md">
                                  /{ent.pattern}/
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 pl-3 pr-5 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <span
                                  className={cn(
                                    "rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold",
                                    ent.source === "builtin"
                                      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                      : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                                  )}
                                >
                                  {ent.source === "builtin"
                                    ? "Built-in"
                                    : "Custom regex"}
                                </span>
                                {ent.source === "custom" && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditCustomModal(ent)}
                                      className="inline-flex items-center gap-1 rounded-md border border-[#DCE3EE] dark:border-white/15 px-2 py-0.5 text-[11px] font-semibold text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F1F5F9] dark:hover:bg-white/10 cursor-pointer"
                                    >
                                      <Pencil className="h-3 w-3" /> Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleDeleteCustomEntity(ent.key)
                                      }
                                      className="inline-flex items-center gap-1 rounded-md border border-rose-200 dark:border-rose-500/30 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" /> Delete
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}

            {/* ── Card 5: Custom Regex Entities ───────────────────────────── */}
            <section className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white dark:bg-[#121827] p-5 shadow-xs flex flex-col gap-3">
              <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                Custom regex entities
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                To identify company-specific employee IDs, customer codes, or
                regional national IDs, add a regex rule below. Saved rules apply
                immediately across all model requests.
              </p>

              {!editorOpen ? (
                <div>
                  <button
                    type="button"
                    onClick={openNewCustomModal}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A73E8] hover:bg-[#1557B0] px-4 py-2 text-xs font-semibold text-white shadow-xs transition cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add custom entity
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSaveCustomEntity}
                  className="rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFD] dark:bg-white/[0.04] p-4 grid grid-cols-1 md:grid-cols-2 gap-3"
                >
                  <div>
                    <label className="block text-[11px] font-semibold text-[#374151] dark:text-[#E5E7EB] mb-1">
                      Entity Name
                    </label>
                    <input
                      type="text"
                      value={customLabel}
                      onChange={(e) => {
                        setCustomLabel(e.target.value);
                        if (!editingOriginalKey && !customKey) {
                          setCustomKey(
                            e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9]+/g, "_")
                              .replace(/^_|_$/g, "")
                          );
                        }
                      }}
                      placeholder="e.g. Employee Badge ID"
                      className="w-full h-9 rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#182032] px-2.5 text-xs text-[#111827] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#374151] dark:text-[#E5E7EB] mb-1">
                      Placeholder Key
                    </label>
                    <input
                      type="text"
                      value={customKey}
                      onChange={(e) => setCustomKey(e.target.value)}
                      placeholder="EMP_BADGE_ID"
                      className="w-full h-9 rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#182032] px-2.5 text-xs font-mono text-[#111827] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#374151] dark:text-[#E5E7EB] mb-1">
                      Regex Pattern
                    </label>
                    <input
                      type="text"
                      value={customPattern}
                      onChange={(e) => setCustomPattern(e.target.value)}
                      placeholder="\bEMP-\d{6}\b"
                      className="w-full h-9 rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#182032] px-2.5 text-xs font-mono text-[#111827] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#374151] dark:text-[#E5E7EB] mb-1">
                      Table Section
                    </label>
                    <select
                      value={customRegion}
                      onChange={(e) =>
                        setCustomRegion(e.target.value as EntityRegion)
                      }
                      className="w-full h-9 rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#182032] px-2.5 text-xs text-[#111827] dark:text-white"
                    >
                      <option value="custom">Custom entities</option>
                      <option value="common">Common (US and EU)</option>
                      <option value="usa">USA</option>
                      <option value="eu">European Union</option>
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#374151] dark:text-[#E5E7EB] mb-1">
                      What it detects
                    </label>
                    <input
                      type="text"
                      value={customDesc}
                      onChange={(e) => setCustomDesc(e.target.value)}
                      placeholder="Internal 6-digit employee badge code"
                      className="w-full h-9 rounded-lg border border-[#DCE3EE] dark:border-white/15 bg-white dark:bg-[#182032] px-2.5 text-xs text-[#111827] dark:text-white"
                    />
                  </div>

                  <div className="md:col-span-2 flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-lg bg-[#1A73E8] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1557B0] cursor-pointer"
                    >
                      {editingOriginalKey ? "Update entity" : "Save custom entity"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorOpen(false)}
                      className="rounded-lg border border-[#DCE3EE] dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* ── Card 6: Try it Live Tester ──────────────────────────────── */}
            <section className="rounded-2xl border border-[#DCE3EE]/90 dark:border-white/10 bg-white dark:bg-[#121827] p-5 shadow-xs flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-[#4285F4]" />
                <h3 className="text-sm font-bold text-[#111827] dark:text-white">
                  Try it
                </h3>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Masks the text with the settings above, exactly as the LLM gateway
                does before sending prompts.
              </p>

              <textarea
                rows={3}
                value={tryText}
                onChange={(e) => setTryText(e.target.value)}
                placeholder="e.g. Email john.miller@acme.de, tax code 19830112-12345, SSN 123-45-6789"
                className="w-full rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFD] dark:bg-white/[0.05] p-3 text-xs text-[#111827] dark:text-white outline-none focus:border-[#4285F4]"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={testing}
                  onClick={() => void handleRunTryIt()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1A73E8] hover:bg-[#1557B0] px-4 py-2 text-xs font-semibold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  {testing ? "Masking…" : "Mask"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTryText(
                      "Email john.miller@acme.de or call +1 415-555-0192. SSN 123-45-6789, IBAN DE89370400440532013000, invoice INV-2026."
                    )
                  }
                  className="rounded-lg border border-[#DCE3EE] dark:border-white/15 px-3 py-1.5 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/10 cursor-pointer"
                >
                  Load sample
                </button>
              </div>

              {tryResult && (
                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border border-[#DCE3EE] dark:border-white/15 bg-[#F8FAFD] dark:bg-[#0B1120] p-3.5 text-xs">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#1A73E8]">
                      Masked Output (Sent to Model)
                    </span>
                    <div className="rounded-lg bg-white dark:bg-[#121827] border border-[#DCE3EE] dark:border-white/10 p-2.5 font-mono text-[11.5px] text-[#111827] dark:text-white whitespace-pre-wrap">
                      {tryResult.masked_text}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Detected &amp; Reversible ({tryResult.matches.length})
                    </span>
                    {tryResult.matches.length === 0 ? (
                      <div className="rounded-lg bg-white dark:bg-[#121827] border border-[#DCE3EE] dark:border-white/10 p-2.5 text-[#64748B]">
                        No active PII matches detected.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 rounded-lg bg-white dark:bg-[#121827] border border-[#DCE3EE] dark:border-white/10 p-2.5">
                        {tryResult.matches.map((m, idx) => (
                          <span
                            key={`${m.placeholder}-${idx}`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] dark:bg-[#4285F4]/20 border border-[#D2E3FC] dark:border-white/10 px-2.5 py-0.5 text-[10.5px] font-mono"
                          >
                            <span className="font-bold text-[#1967D2] dark:text-[#93C5FD]">
                              {m.placeholder}
                            </span>
                            <span className="text-[#64748B]">→</span>
                            <span className="text-[#111827] dark:text-white">
                              {m.original}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </SettingsLayouts.Body>
    </SettingsLayouts.Root>
  );
}
