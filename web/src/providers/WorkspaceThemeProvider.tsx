"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type QplusWorkspaceTheme = "aurora" | "oatmeal" | "volt" | "midnight";

export interface ThemePresetMeta {
  id: QplusWorkspaceTheme;
  name: string;
  tagline: string;
  swatch: string;
  accent: string;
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
    id: "oatmeal",
    name: "Oatmeal Editorial",
    tagline: "Warm porcelain studio canvas",
    swatch: "linear-gradient(135deg, #FAF7F0 0%, #EDE7D7 60%, #343CED 100%)",
    accent: "#343CED",
  },
  {
    id: "volt",
    name: "Volt Kinetic",
    tagline: "High-energy neon lime horizon",
    swatch: "linear-gradient(135deg, #D8FD49 0%, #343CED 65%, #0A0A0A 100%)",
    accent: "#0B875B",
  },
  {
    id: "midnight",
    name: "Obsidian Cosmos",
    tagline: "Deep sapphire nebula depth",
    swatch: "linear-gradient(135deg, #0D1638 0%, #343CED 60%, #6366F1 100%)",
    accent: "#6366F1",
  },
];

const STORAGE_KEY = "qplus_workspace_theme";

interface WorkspaceThemeContextValue {
  workspaceTheme: QplusWorkspaceTheme;
  setWorkspaceTheme: (theme: QplusWorkspaceTheme) => void;
}

const WorkspaceThemeContext = createContext<WorkspaceThemeContextValue>({
  workspaceTheme: "aurora",
  setWorkspaceTheme: () => {},
});

export function WorkspaceThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [workspaceTheme, setWorkspaceThemeState] =
    useState<QplusWorkspaceTheme>("aurora");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(
        STORAGE_KEY
      ) as QplusWorkspaceTheme | null;
      if (
        saved &&
        WORKSPACE_THEME_PRESETS.some((preset) => preset.id === saved)
      ) {
        setWorkspaceThemeState(saved);
        document.documentElement.dataset.qplusTheme = saved;
      } else {
        document.documentElement.dataset.qplusTheme = "aurora";
      }
    } catch {
      document.documentElement.dataset.qplusTheme = "aurora";
    }
  }, []);

  const setWorkspaceTheme = (theme: QplusWorkspaceTheme) => {
    setWorkspaceThemeState(theme);
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
      document.documentElement.dataset.qplusTheme = theme;
    } catch {
      // Ignore storage failures in restricted contexts
    }
  };

  return (
    <WorkspaceThemeContext.Provider
      value={{ workspaceTheme, setWorkspaceTheme }}
    >
      {children}
    </WorkspaceThemeContext.Provider>
  );
}

export function useWorkspaceTheme() {
  return useContext(WorkspaceThemeContext);
}
