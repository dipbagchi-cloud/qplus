"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTheme } from "next-themes";
import {
  Activity,
  Ban,
  Check,
  CloudSnow,
  Droplets,
  Grid3X3,
  Layers,
  Moon,
  Network,
  Orbit,
  Palette,
  Snowflake,
  Sparkles,
  Sun,
  Waves,
  Wind,
  X,
} from "lucide-react";
import {
  ATMOSPHERE_EFFECT_PRESETS,
  type ChatAtmosphereEffect,
  useWorkspaceTheme,
  WORKSPACE_THEME_PRESETS,
} from "@/providers/WorkspaceThemeProvider";
import { cn } from "@opal/utils";

const EFFECT_ICONS: Record<
  ChatAtmosphereEffect,
  React.ComponentType<{ className?: string }>
> = {
  "gravity-well": Orbit,
  "interactive-constellation": Network,
  "cursor-aurora": Sparkles,
  "ripple-rings": Activity,
  "prism-bokeh": Layers,
  "matrix-rain": Droplets,
  "antigravity-snow": Snowflake,
  "falling-snow": CloudSnow,
  "aurora-ribbons": Waves,
  "starfield-drift": Sparkles,
  fireflies: Wind,
  "kinetic-grid": Grid3X3,
  "living-orbs": Palette,
  none: Ban,
};

/**
 * Interactive inner-page theme & atmosphere switcher combining 12 modern
 * studio palettes, 14 GPU/Canvas interactive & CSS effects (mouse-reactive
 * particles, ripples, spotlight, neural constellation, antigravity snow),
 * intensity toggle, and Light/Dark switching.
 */
export default function WorkspaceThemeSwitcher({
  compact = false,
  align = "end",
}: {
  compact?: boolean;
  align?: "start" | "end";
}) {
  const {
    workspaceTheme,
    setWorkspaceTheme,
    atmosphereEffect,
    setAtmosphereEffect,
    effectIntensity,
    setEffectIntensity,
  } = useWorkspaceTheme();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);

  const isDark = resolvedTheme === "dark";
  const currentPreset =
    WORKSPACE_THEME_PRESETS.find((p) => p.id === workspaceTheme) ??
    WORKSPACE_THEME_PRESETS[0]!;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Switch workspace theme and interactive background"
        title="Customize Chat Background & Interactive FX"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-border-01 bg-background-tint-01/90 hover:bg-background-tint-02 transition-all cursor-pointer shadow-2xs",
          compact
            ? "h-8 px-2.5 text-xs font-semibold"
            : "h-9 px-3.5 text-xs font-semibold"
        )}
      >
        <span
          className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
          style={{ background: currentPreset.swatch }}
        />
        {!compact && (
          <span className="hidden lg:inline text-text-04">
            {currentPreset.name}
          </span>
        )}
        <Palette className="h-3.5 w-3.5 text-text-03" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              className={cn(
                "absolute top-full mt-2 z-50 w-[340px] max-h-[82vh] overflow-y-auto rounded-20 border border-border-01 bg-background-neutral-00/95 backdrop-blur-xl p-3.5 shadow-[0_24px_60px_-16px_rgba(10,10,10,0.28)] flex flex-col gap-3",
                align === "end" ? "right-0" : "left-0"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-03">
                  Interactive Canvas &amp; Themes
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full p-1 text-text-03 hover:bg-background-tint-02 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Color Atmosphere Grid */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-[0.07em] text-text-03">
                  Studio Palette ({WORKSPACE_THEME_PRESETS.length})
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {WORKSPACE_THEME_PRESETS.map((preset) => {
                    const selected = workspaceTheme === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.tagline}
                        onClick={() => {
                          setWorkspaceTheme(preset.id);
                          if (preset.preferredMode === "dark" && !isDark) {
                            setTheme("dark");
                          } else if (
                            preset.preferredMode === "light" &&
                            isDark
                          ) {
                            setTheme("light");
                          }
                        }}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-12 border px-2.5 py-1.5 text-left transition-all cursor-pointer min-w-0",
                          selected
                            ? "border-[#343CED] bg-[#ECEEFF]/75 dark:bg-[#23295E]/75"
                            : "border-border-01 bg-background-tint-01/60 hover:bg-background-tint-02"
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-4 w-4 rounded-full border border-black/10 shrink-0 shadow-xs"
                            style={{ background: preset.swatch }}
                          />
                          <span className="text-[11px] font-semibold text-text-05 truncate">
                            {preset.name}
                          </span>
                        </div>
                        {selected && (
                          <Check className="h-3.5 w-3.5 text-[#343CED] dark:text-[#D8FD49] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive & CSS Motion Effect */}
              <div className="flex flex-col gap-1.5 pt-1 border-t border-border-01/80">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.07em] text-text-03">
                    Motion &amp; Interactive FX ({ATMOSPHERE_EFFECT_PRESETS.length})
                  </span>
                  <div className="inline-flex rounded-full border border-border-01 bg-background-tint-01 p-0.5 text-[10px]">
                    {(["subtle", "vivid"] as const).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setEffectIntensity(level)}
                        className={cn(
                          "rounded-full px-2 py-0.5 font-semibold capitalize transition-colors cursor-pointer",
                          effectIntensity === level
                            ? "bg-[#343CED] text-white"
                            : "text-text-03 hover:text-text-05"
                        )}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {ATMOSPHERE_EFFECT_PRESETS.map((eff) => {
                    const Icon = EFFECT_ICONS[eff.id];
                    const selected = atmosphereEffect === eff.id;
                    return (
                      <button
                        key={eff.id}
                        type="button"
                        title={eff.tagline}
                        onClick={() => setAtmosphereEffect(eff.id)}
                        className={cn(
                          "flex items-center justify-between gap-1.5 rounded-12 border px-2 py-1.5 text-left transition-all cursor-pointer min-w-0",
                          selected
                            ? "border-[#343CED] bg-[#343CED]/10 text-[#343CED] dark:bg-[#8B94FF]/15 dark:text-[#A5ADFF]"
                            : "border-border-01 bg-background-tint-01/60 text-text-04 hover:bg-background-tint-02 hover:text-text-05"
                        )}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="text-[11px] font-medium truncate">
                            {eff.name}
                          </span>
                        </span>
                        {eff.interactive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#0B875B] dark:bg-[#D8FD49] shrink-0" title="Cursor & Click Reactive" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Light / Dark Mode Switch */}
              <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-border-01/80">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-12 py-1.5 text-xs font-semibold border cursor-pointer transition-all",
                    !isDark
                      ? "bg-[#343CED] text-white border-[#343CED]"
                      : "bg-background-tint-01 text-text-03 border-border-01 hover:text-text-05"
                  )}
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-12 py-1.5 text-xs font-semibold border cursor-pointer transition-all",
                    isDark
                      ? "bg-[#343CED] text-white border-[#343CED]"
                      : "bg-background-tint-01 text-text-03 border-border-01 hover:text-text-05"
                  )}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
