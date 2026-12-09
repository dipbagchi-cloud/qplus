// Central TanStack Query key registry (mirrors web's src/lib/swr-keys.ts).
//
// All useQuery / invalidateQueries / setQueryData calls reference these instead
// of inline arrays, so keys stay greppable and consistent. Keys are arrays (the
// TanStack requirement); use `as const` so the literal types are preserved.
// For dynamic keys (per-id endpoints), use a builder function.
export const QUERY_KEYS = {
  // ── User ──────────────────────────────────────────────────────────────────
  // Keyed by serverUrl so switching instances never serves the previous
  // backend's authenticated identity from cache.
  me: (serverUrl: string | null) => ["me", serverUrl] as const,

  // ── Auth ──────────────────────────────────────────────────────────────────
  // Keyed by serverUrl so switching instances refetches the new backend's
  // config (and so a null/unset URL has its own cache entry).
  authType: (serverUrl: string | null) => ["auth-type", serverUrl] as const,

  // ── Chat, Agents, Projects, Models ────────────────────────────────────────
  chatSessions: (serverUrl: string | null, projectId?: number | null) =>
    ["chat-sessions", serverUrl, projectId ?? null] as const,
  chatSession: (serverUrl: string | null, sessionId: string | null) =>
    ["chat-session", serverUrl, sessionId] as const,
  personas: (serverUrl: string | null) => ["personas", serverUrl] as const,
  projects: (serverUrl: string | null) => ["projects", serverUrl] as const,
  llmProviders: (serverUrl: string | null) =>
    ["llm-providers", serverUrl] as const,
};
