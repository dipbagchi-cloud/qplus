export type GovernanceRoleKey = "member" | "editor" | "admin";

export interface GovernanceGroup {
  id: string;
  name: string;
  description: string;
  is_system_role: boolean;
  role_key: GovernanceRoleKey | null;
  member_emails: string[];
  allowed_provider_ids: number[];
  created_at: string;
  updated_at: string;
}

export interface DirectoryGroupChip {
  id: string;
  name: string;
  role_key: GovernanceRoleKey | null;
}

export interface DirectoryUserView {
  id: string | null;
  email: string;
  display_name: string;
  source: "SSO" | "Local";
  role: string | null;
  status: "active" | "inactive" | "invited" | "disabled";
  can_chat: boolean;
  groups: DirectoryGroupChip[];
  last_activity_at: string | null;
  failed_tries: number;
  total_tries: number;
  last_error_reason: string | null;
  directory_only: boolean;
}

export interface ProviderAccessView {
  id: number;
  name: string;
  provider: string;
  is_public: boolean;
  visible_models: string[];
  assigned_group_ids: string[];
}

export interface DirectorySnapshotResponse {
  users: DirectoryUserView[];
  groups: GovernanceGroup[];
  role_permissions: Record<GovernanceRoleKey, Record<string, boolean>>;
  role_member_counts: Record<GovernanceRoleKey, number>;
  providers: ProviderAccessView[];
  last_directory_sync_at: string | null;
  directory_only_hidden_count: number;
}

export interface GovernancePermissionCatalogItem {
  key: string;
  section:
    | "CHAT & MODELS"
    | "AGENTS & ACTIONS"
    | "DOCUMENTS & KNOWLEDGE"
    | "PEOPLE & PRIVACY"
    | "USAGE & AUDIT";
  title: string;
  detail: string;
}

export const GOVERNANCE_API_BASE = "/api/admin/access-governance";

export const GOVERNANCE_PERMISSION_SECTIONS: GovernancePermissionCatalogItem["section"][] =
  [
    "CHAT & MODELS",
    "AGENTS & ACTIONS",
    "DOCUMENTS & KNOWLEDGE",
    "PEOPLE & PRIVACY",
    "USAGE & AUDIT",
  ];

export const GOVERNANCE_PERMISSION_CATALOG: GovernancePermissionCatalogItem[] = [
  {
    key: "model.manage",
    section: "CHAT & MODELS",
    title: "Configure models, model groups and ceilings",
    detail: "opens Spending & limits, Models, Model access",
  },
  {
    key: "platform.manage",
    section: "CHAT & MODELS",
    title: "Manage platform-wide notices and the changelog shown in chat",
    detail:
      "opens Chat settings, Answers & suggestions, Standard answers, Image generation, Speech, Banners, Release notes, Featured agents, Featured prompts, Workflows, Workflow settings, My Day, Appearance & branding, q.core, System info",
  },
  {
    key: "mcp.manage",
    section: "AGENTS & ACTIONS",
    title:
      "Manage MCP connectors (enable/disable at platform level, view usage)",
    detail: "opens MCP connectors",
  },
  {
    key: "connector.manage",
    section: "DOCUMENTS & KNOWLEDGE",
    title: "Configure connectors and trigger syncs",
    detail:
      "opens Connectors, Uploaded files, Web sites, Document sets, Document explorer",
  },
  {
    key: "brain.manage",
    section: "DOCUMENTS & KNOWLEDGE",
    title:
      "Manage project brains — view stats, toggle capture/consolidate per project",
    detail: "opens Project brains, User brains",
  },
  {
    key: "iam.manage",
    section: "PEOPLE & PRIVACY",
    title: "Create/modify users, groups, roles",
    detail: "opens Members & groups, Roles, Admin sign-in, Service accounts",
  },
  {
    key: "pii.manage",
    section: "PEOPLE & PRIVACY",
    title:
      "Choose which PII types are masked before text goes to external models",
    detail: "opens PII masking",
  },
  {
    key: "guardrails.manage",
    section: "PEOPLE & PRIVACY",
    title:
      "Switch LLM guardrails (moderation, jailbreak, injection, groundedness) on and off and see their hits",
    detail: "opens Guardrails",
  },
  {
    key: "dpia.manage",
    section: "PEOPLE & PRIVACY",
    title: "Run DPIA / data-subject erasure",
    detail: "opens DPIA & erasure",
  },
  {
    key: "usage.view",
    section: "USAGE & AUDIT",
    title: "View usage and spend dashboards",
    detail: "opens Overview, Alerts, Projects",
  },
  {
    key: "usage.view_users",
    section: "USAGE & AUDIT",
    title:
      "See per-person model-suggestion use (needs per-user recording; every view is audited)",
    detail: "",
  },
  {
    key: "accuracy.view",
    section: "USAGE & AUDIT",
    title: "View response-accuracy monitoring",
    detail: "opens Analytics",
  },
  {
    key: "audit.view",
    section: "USAGE & AUDIT",
    title: "View audit and compliance reports",
    detail: "opens Audit log",
  },
];

export async function apiJson<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const resp = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (!resp.ok) {
    const body = await resp.json().catch(() => null);
    throw new Error(body?.detail || `Request failed (${resp.status})`);
  }
  return (await resp.json()) as T;
}
