"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTheme } from "next-themes";
import { Check, Moon, Palette, Sun, X } from "lucide-react";
import {
  useWorkspaceTheme,
  WORKSPACE_THEME_PRESETS,
} from "@/providers/WorkspaceThemeProvider";
import { cn } from "@opal/utils";

/**
 * Interactive inner-page theme switcher combining color mood presets
 * ("Aurora Cobalt", "Oatmeal Editorial", "Volt Kinetic", "Obsidian Cosmos")
 * with instant Light / Dark switching.
 */
export default function WorkspaceThemeSwitcher({
  compact = false,
  align = "end",
}: {
  compact?: boolean;
  align?: "start" | "end";
}) {
  const { workspaceTheme, setWorkspaceTheme } = useWorkspaceTheme();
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
        aria-label="Switch workspace theme"
        title="Customize Workspace Theme"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-border-01 bg-background-tint-01/90 hover:bg-background-tint-02 transition-all cursor-pointer shadow-2xs",
          compact ? "h-8 px-2.5 text-xs font-semibold" : "h-9 px-3.5 text-xs font-semibold"
        )}
      >
        <span
          className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0"
          style={{ background: currentPreset.swatch }}
        />
        {!compact && <span className="hidden lg:inline text-text-04">{currentPreset.name}</span>}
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
                "absolute top-full mt-2 z-50 w-72 rounded-20 border border-border-01 bg-background-neutral-00/95 backdrop-blur-xl p-3.5 shadow-[0_24px_60px_-16px_rgba(10,10,10,0.28)] flex flex-col gap-3",
                align === "end" ? "right-0" : "left-0"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-03">
                  Canvas Atmosphere
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full p-1 text-text-03 hover:bg-background-tint-02 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                {WORKSPACE_THEME_PRESETS.map((preset) => {
                  const selected = workspaceTheme === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setWorkspaceTheme(preset.id);
                        if (preset.id === "midnight" && !isDark) {
                          setTheme("dark");
                        } else if (preset.id === "oatmeal" && isDark) {
                          setTheme("light");
                        }
                      }}
                      className={cn(
                        "flex items-center justify-between gap-2.5 rounded-12 border px-2.5 py-2 text-left transition-all cursor-pointer",
                        selected
                          ? "border-[#343CED] bg-[#ECEEFF]/70 dark:bg-[#23295E]/70"
                          : "border-border-01 bg-background-tint-01/60 hover:bg-background-tint-02"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-6 w-6 rounded-full border border-black/10 shrink-0 shadow-xs"
                          style={{ background: preset.swatch }}
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-bold text-text-05 truncate">
                            {preset.name}
                          </span>
                          <span className="text-[10px] text-text-03 truncate">
                            {preset.tagline}
                          </span>
                        </div>
                      </div>
                      {selected && (
                        <Check className="h-4 w-4 text-[#343CED] dark:text-[#D8FD49] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Light / Dark Mode Switch */}
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-border-01">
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
