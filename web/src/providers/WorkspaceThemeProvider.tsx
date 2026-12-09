"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type QCoreWorkspaceTheme =
  | "aurora"
  | "glacier"
  | "oatmeal"
  | "volt"
  | "rosewood"
  | "emerald"
  | "nebula"
  | "midnight"
  | "cyber-slate"
  | "matcha-cream"
  | "lavender-haze"
  | "crimson-velvet";

export type ChatAtmosphereEffect =
  | "interactive-constellation"
  | "gravity-well"
  | "cursor-aurora"
  | "prism-bokeh"
  | "ripple-rings"
  | "matrix-rain"
  | "antigravity-snow"
  | "falling-snow"
  | "aurora-ribbons"
  | "starfield-drift"
  | "fireflies"
  | "kinetic-grid"
  | "living-orbs"
  | "none";

export type EffectIntensity = "subtle" | "vivid";

export interface ThemePresetMeta {
  id: QCoreWorkspaceTheme;
  name: string;
  tagline: string;
  swatch: string;
  accent: string;
  preferredMode?: "light" | "dark";
}

export interface AtmosphereEffectMeta {
  id: ChatAtmosphereEffect;
  name: string;
  tagline: string;
  interactive?: boolean;
}

export const WORKSPACE_THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: "aurora",
    name: "Aurora Cobalt",
    tagline: "Luminous silk & Electric Blue",
    swatch: "linear-gradient(135deg, #343CED 0%, #8FA2FF 55%, #D8FD49 100%)",
    accent: "#343CED",
  },
  {
    id: "glacier",
    name: "Arctic Glacier",
    tagline: "Frosted ice & crisp cerulean mist",
    swatch: "linear-gradient(135deg, #E0F2FE 0%, #7DD3FC 50%, #343CED 100%)",
    accent: "#0284C7",
  },
  {
    id: "cyber-slate",
    name: "Graphite Studio",
    tagline: "Matte obsidian & electric cyan edge",
    swatch: "linear-gradient(135deg, #1E293B 0%, #38BDF8 55%, #6366F1 100%)",
    accent: "#0EA5E9",
  },
  {
    id: "lavender-haze",
    name: "Iris Vapor",
    tagline: "Dreamy periwinkle silk & pearl white",
    swatch: "linear-gradient(135deg, #EEF2FF 0%, #A78BFA 55%, #6366F1 100%)",
    accent: "#7C3AED",
  },
  {
    id: "oatmeal",
    name: "Oatmeal Editorial",
    tagline: "Warm porcelain studio canvas",
    swatch: "linear-gradient(135deg, #FAF7F0 0%, #EDE7D7 60%, #343CED 100%)",
    accent: "#343CED",
    preferredMode: "light",
  },
  {
    id: "matcha-cream",
    name: "Zen Matcha",
    tagline: "Japanese sage mist & warm cream",
    swatch: "linear-gradient(135deg, #F7FEE7 0%, #84CC16 55%, #059669 100%)",
    accent: "#16A34A",
    preferredMode: "light",
  },
  {
    id: "volt",
    name: "Volt Kinetic",
    tagline: "High-energy neon lime horizon",
    swatch: "linear-gradient(135deg, #D8FD49 0%, #343CED 65%, #0A0A0A 100%)",
    accent: "#0B875B",
  },
  {
    id: "rosewood",
    name: "Rosewood Quartz",
    tagline: "Velvet plum, rose mist & twilight",
    swatch: "linear-gradient(135deg, #FDF2F8 0%, #EC4899 55%, #6D28D9 100%)",
    accent: "#DB2777",
  },
  {
    id: "emerald",
    name: "Forest Aura",
    tagline: "Deep moss & bioluminescent mint",
    swatch: "linear-gradient(135deg, #064E3B 0%, #10B981 55%, #A7F3D0 100%)",
    accent: "#059669",
    preferredMode: "dark",
  },
  {
    id: "nebula",
    name: "Solar Nebula",
    tagline: "Warm coral bloom & indigo silk",
    swatch: "linear-gradient(135deg, #FFF7ED 0%, #FB923C 50%, #4F46E5 100%)",
    accent: "#EA580C",
  },
  {
    id: "crimson-velvet",
    name: "Nocturne Ruby",
    tagline: "Burgundy velvet & rose-gold luster",
    swatch: "linear-gradient(135deg, #4C0519 0%, #F43F5E 55%, #FB7185 100%)",
    accent: "#E11D48",
    preferredMode: "dark",
  },
  {
    id: "midnight",
    name: "Obsidian Cosmos",
    tagline: "Deep sapphire nebula depth",
    swatch: "linear-gradient(135deg, #0D1638 0%, #343CED 60%, #6366F1 100%)",
    accent: "#6366F1",
    preferredMode: "dark",
  },
];

export const ATMOSPHERE_EFFECT_PRESETS: AtmosphereEffectMeta[] = [
  {
    id: "gravity-well",
    name: "Repel Snow",
    tagline: "Antigravity flakes scatter from cursor + click bursts",
    interactive: true,
  },
  {
    id: "interactive-constellation",
    name: "Neural Mesh",
    tagline: "Dynamic nodes tether cleanly to your cursor",
    interactive: true,
  },
  {
    id: "cursor-aurora",
    name: "Cursor Spotlight",
    tagline: "Silk iridescent light follows your pointer",
    interactive: true,
  },
  {
    id: "ripple-rings",
    name: "Sonic Ripples",
    tagline: "Ambient waves + frosted ripples where you click",
    interactive: true,
  },
  {
    id: "prism-bokeh",
    name: "Prism Parallax",
    tagline: "Layered liquid glass orbs tilt with cursor",
    interactive: true,
  },
  {
    id: "matrix-rain",
    name: "Data Filaments",
    tagline: "Sleek vertical fiber-optic micro-streams",
  },
  {
    id: "antigravity-snow",
    name: "Antigravity Snow",
    tagline: "Weightless rising crystal motes",
  },
  {
    id: "falling-snow",
    name: "Winter Cascade",
    tagline: "Serene diagonal snowfall",
  },
  {
    id: "aurora-ribbons",
    name: "Aurora Borealis",
    tagline: "Flowing northern-lights silk",
  },
  {
    id: "starfield-drift",
    name: "Deep Starfield",
    tagline: "Twinkling parallax cosmos",
  },
  {
    id: "fireflies",
    name: "Firefly Spores",
    tagline: "Warm glowing bokeh drift",
  },
  {
    id: "kinetic-grid",
    name: "Cyber Blueprint",
    tagline: "Architectural pulse grid",
  },
  {
    id: "living-orbs",
    name: "Silk Orbs",
    tagline: "Soft ambient glow spheres",
  },
  {
    id: "none",
    name: "Clean Minimal",
    tagline: "Zero motion, pure focus",
  },
];

const STORAGE_KEY = "qcore_workspace_theme";
const EFFECT_STORAGE_KEY = "qcore_chat_atmosphere_effect";
const INTENSITY_STORAGE_KEY = "qcore_chat_effect_intensity";

interface WorkspaceThemeContextValue {
  workspaceTheme: QCoreWorkspaceTheme;
  setWorkspaceTheme: (theme: QCoreWorkspaceTheme) => void;
  atmosphereEffect: ChatAtmosphereEffect;
  setAtmosphereEffect: (effect: ChatAtmosphereEffect) => void;
  effectIntensity: EffectIntensity;
  setEffectIntensity: (intensity: EffectIntensity) => void;
}

const WorkspaceThemeContext = createContext<WorkspaceThemeContextValue>({
  workspaceTheme: "aurora",
  setWorkspaceTheme: () => {},
  atmosphereEffect: "gravity-well",
  setAtmosphereEffect: () => {},
  effectIntensity: "vivid",
  setEffectIntensity: () => {},
});

export function WorkspaceThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [workspaceTheme, setWorkspaceThemeState] =
    useState<QCoreWorkspaceTheme>("aurora");
  const [atmosphereEffect, setAtmosphereEffectState] =
    useState<ChatAtmosphereEffect>("gravity-well");
  const [effectIntensity, setEffectIntensityState] =
    useState<EffectIntensity>("vivid");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        STORAGE_KEY
      ) as QCoreWorkspaceTheme | null;
      if (
        saved &&
        WORKSPACE_THEME_PRESETS.some((preset) => preset.id === saved)
      ) {
        setWorkspaceThemeState(saved);
        document.documentElement.dataset.qcoreTheme = saved;
      } else {
        document.documentElement.dataset.qcoreTheme = "aurora";
      }

      const savedEffect = window.localStorage.getItem(
        EFFECT_STORAGE_KEY
      ) as ChatAtmosphereEffect | null;
      if (
        savedEffect &&
        ATMOSPHERE_EFFECT_PRESETS.some((ef) => ef.id === savedEffect)
      ) {
        setAtmosphereEffectState(savedEffect);
      }

      const savedIntensity = window.localStorage.getItem(
        INTENSITY_STORAGE_KEY
      ) as EffectIntensity | null;
      if (savedIntensity === "subtle" || savedIntensity === "vivid") {
        setEffectIntensityState(savedIntensity);
      }
    } catch {
      document.documentElement.dataset.qcoreTheme = "aurora";
    }
  }, []);

  const setWorkspaceTheme = (theme: QCoreWorkspaceTheme) => {
    setWorkspaceThemeState(theme);
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
      document.documentElement.dataset.qcoreTheme = theme;
    } catch {
      // Ignore storage failures in restricted contexts
    }
  };

  const setAtmosphereEffect = (effect: ChatAtmosphereEffect) => {
    setAtmosphereEffectState(effect);
    try {
      window.localStorage.setItem(EFFECT_STORAGE_KEY, effect);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  };

  const setEffectIntensity = (intensity: EffectIntensity) => {
    setEffectIntensityState(intensity);
    try {
      window.localStorage.setItem(INTENSITY_STORAGE_KEY, intensity);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  };

  return (
    <WorkspaceThemeContext.Provider
      value={{
        workspaceTheme,
        setWorkspaceTheme,
        atmosphereEffect,
        setAtmosphereEffect,
        effectIntensity,
        setEffectIntensity,
      }}
    >
      {children}
    </WorkspaceThemeContext.Provider>
  );
}

export function useWorkspaceTheme() {
  return useContext(WorkspaceThemeContext);
}
