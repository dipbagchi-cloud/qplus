import { create } from "zustand";

import type { LLMOverride } from "@/api/types";

interface WorkspaceState {
  activeSessionId: string | null;
  activePersonaId: number;
  activeProjectId: number | null;
  selectedModel: LLMOverride | null;
  selectedModelLabel: string | null;
  deepResearch: boolean;
  setActiveSession: (sessionId: string | null) => void;
  setActivePersona: (personaId: number) => void;
  setActiveProject: (projectId: number | null) => void;
  setSelectedModel: (
    model: LLMOverride | null,
    label?: string | null,
  ) => void;
  setDeepResearch: (enabled: boolean) => void;
  startNewChat: (opts?: { personaId?: number; projectId?: number | null }) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  activeSessionId: null,
  activePersonaId: 0,
  activeProjectId: null,
  selectedModel: null,
  selectedModelLabel: null,
  deepResearch: false,
  setActiveSession: (activeSessionId) => set({ activeSessionId }),
  setActivePersona: (activePersonaId) => set({ activePersonaId }),
  setActiveProject: (activeProjectId) => set({ activeProjectId }),
  setSelectedModel: (selectedModel, label = null) =>
    set({ selectedModel, selectedModelLabel: label }),
  setDeepResearch: (deepResearch) => set({ deepResearch }),
  startNewChat: (opts) =>
    set((state) => ({
      activeSessionId: null,
      activePersonaId: opts?.personaId ?? state.activePersonaId,
      activeProjectId:
        opts && "projectId" in opts ? (opts.projectId ?? null) : null,
    })),
}));
