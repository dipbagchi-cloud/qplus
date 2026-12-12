import { ChatSession } from "@/app/app/types";
import { MinimalAgent } from "@/lib/agents/types";
import type { Project, ProjectFile } from "@/lib/projects/types";
import { MinimalUserGroupSnapshot } from "@/hooks/useShareableGroups";
import { Permission, User } from "@/lib/types";

function isAdminUser(user: User | null | undefined): boolean {
  return (user?.effective_permissions ?? []).includes(
    Permission.FULL_ADMIN_PANEL_ACCESS
  );
}

export type BrainCategory =
  | "people"
  | "organisation"
  | "projects"
  | "topics"
  | "preferences"
  | "files";

export const BRAIN_CATEGORY_META: Record<
  BrainCategory,
  {
    label: string;
    color: string;
    ringClass: string;
    pillClass: string;
  }
> = {
  people: {
    label: "People",
    color: "#343CED",
    ringClass: "border-[#343CED]",
    pillClass: "bg-[#343CED]/10 text-[#343CED] dark:text-[#8B94FF]",
  },
  organisation: {
    label: "Organisation",
    color: "#DB2777",
    ringClass: "border-[#DB2777]",
    pillClass: "bg-[#DB2777]/10 text-[#DB2777] dark:text-[#F472B6]",
  },
  projects: {
    label: "Projects & work",
    color: "#7C3AED",
    ringClass: "border-[#7C3AED]",
    pillClass: "bg-[#7C3AED]/10 text-[#7C3AED] dark:text-[#A78BFA]",
  },
  topics: {
    label: "Topics & expertise",
    color: "#0B875B",
    ringClass: "border-[#0B875B]",
    pillClass: "bg-[#0B875B]/10 text-[#0B875B] dark:text-[#34D399]",
  },
  preferences: {
    label: "Preferences",
    color: "#D97706",
    ringClass: "border-[#D97706]",
    pillClass: "bg-[#D97706]/10 text-[#D97706] dark:text-[#FBBF24]",
  },
  files: {
    label: "Files & places",
    color: "#0284C7",
    ringClass: "border-[#0284C7]",
    pillClass: "bg-[#0284C7]/10 text-[#0284C7] dark:text-[#38BDF8]",
  },
};

export interface BrainNode {
  id: string;
  label: string;
  subtitle?: string;
  category: BrainCategory;
  isRoot?: boolean;
  isHub?: boolean;
  weight: number;
  provenance: string;
  description: string;
  href?: string;
}

export interface BrainEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  requests: number;
  sessions: number;
  estimatedTokens: number;
}

export interface ModelUsageShare {
  model: string;
  count: number;
  pct: number;
}

export interface PersonaAnalyticsSummary {
  totalRequests: number;
  totalSessions: number;
  estimatedTokens: number;
  activeDays: number;
  dailySeries: DailyActivityPoint[];
  modelShares: ModelUsageShare[];
}

export function deriveDisplayName(user: User | null): string {
  const saved = user?.personalization?.name?.trim();
  if (saved) return saved;
  const email = user?.email ?? "";
  const local = email.split("@")[0] ?? "Workspace User";
  return local
    .replace(/[._+-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function deriveDomainOrg(user: User | null, appName: string): string {
  const email = user?.email ?? "";
  const domain = email.split("@")[1];
  if (!domain || domain === "example.com") return appName;
  const orgPart = domain.split(".")[0] ?? appName;
  return orgPart.charAt(0).toUpperCase() + orgPart.slice(1);
}

export function buildUsageTelemetry(
  chatSessions: ChatSession[],
  user: User | null,
  fallbackDefaultModel: string | null
): PersonaAnalyticsSummary {
  const now = new Date();
  const days: DailyActivityPoint[] = [];
  const dayMap = new Map<string, DailyActivityPoint>();

  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const pt: DailyActivityPoint = {
      dateKey: key,
      label,
      requests: 0,
      sessions: 0,
      estimatedTokens: 0,
    };
    days.push(pt);
    dayMap.set(key, pt);
  }

  const modelCounts = new Map<string, number>();
  const defaultModel =
    user?.preferences?.default_model || fallbackDefaultModel || "Default Workspace LLM";

  let recentRequests = 0;
  let recentSessions = 0;

  for (const session of chatSessions) {
    const createdStr = session.time_created;
    const modelName = session.current_alternate_model || defaultModel;
    modelCounts.set(modelName, (modelCounts.get(modelName) ?? 0) + 1);

    if (!createdStr) continue;
    const key = new Date(createdStr).toISOString().slice(0, 10);
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.sessions += 1;
      // Each persisted session represents at least one prompt/response turn
      const sessionTitleWords = (session.name ?? "").trim().split(/\s+/).filter(Boolean).length;
      const estimatedTurns = sessionTitleWords > 3 ? 2 : 1;
      bucket.requests += estimatedTurns;
      bucket.estimatedTokens += estimatedTurns * 850;
      recentRequests += estimatedTurns;
      recentSessions += 1;
    }
  }

  if (modelCounts.size === 0 && defaultModel) {
    modelCounts.set(defaultModel, 1);
  }

  const totalModelCount = Array.from(modelCounts.values()).reduce((a, b) => a + b, 0) || 1;
  const modelShares: ModelUsageShare[] = Array.from(modelCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([model, count]) => ({
      model,
      count,
      pct: Math.round((count / totalModelCount) * 100),
    }));

  const activeDays = days.filter((d) => d.sessions > 0).length;
  const estimatedTokens = days.reduce((acc, d) => acc + d.estimatedTokens, 0);

  return {
    totalRequests: recentRequests,
    totalSessions: recentSessions,
    estimatedTokens,
    activeDays,
    dailySeries: days,
    modelShares,
  };
}

export function buildKnowledgeBrain({
  user,
  appName,
  chatSessions,
  projects,
  recentFiles,
  agents,
  groups,
  modelShares,
}: {
  user: User | null;
  appName: string;
  chatSessions: ChatSession[];
  projects: Project[];
  recentFiles: ProjectFile[];
  agents: MinimalAgent[];
  groups: MinimalUserGroupSnapshot[];
  modelShares: ModelUsageShare[];
}): { nodes: BrainNode[]; edges: BrainEdge[] } {
  const nodes: BrainNode[] = [];
  const edges: BrainEdge[] = [];
  const seenIds = new Set<string>();

  const pushNode = (node: BrainNode) => {
    if (seenIds.has(node.id)) return;
    seenIds.add(node.id);
    nodes.push(node);
  };

  const pushEdge = (source: string, target: string, relation: string) => {
    if (!seenIds.has(source) || !seenIds.has(target)) return;
    edges.push({
      id: `${source}__${target}__${relation}`,
      source,
      target,
      relation,
    });
  };

  const displayName = deriveDisplayName(user);
  const roleLabel = user?.personalization?.role?.trim() || (isAdminUser(user) ? "Admin" : "Member");
  const orgName = deriveDomainOrg(user, appName);

  // Root Identity Node
  pushNode({
    id: "user-root",
    label: displayName,
    subtitle: roleLabel,
    category: "people",
    isRoot: true,
    weight: 10,
    provenance: "Account Identity (/api/me)",
    description: `${displayName} (${user?.email ?? "signed-in user"})`,
    href: "/app/settings/account",
  });

  // Organisation Hub + Nodes
  pushNode({
    id: "hub-org",
    label: `Organisation (${groups.length + (user?.team_name && user.team_name !== "public" ? 2 : 1)})`,
    subtitle: orgName,
    category: "organisation",
    isHub: true,
    weight: 7,
    provenance: "Workspace Directory",
    description: `Connected organization & access groups for ${orgName}.`,
  });
  pushEdge("user-root", "hub-org", "belongs to");

  pushNode({
    id: "org-workspace",
    label: orgName,
    subtitle: isAdminUser(user) ? "Admin Role" : "Workspace",
    category: "organisation",
    weight: 5,
    provenance: "Sign-in Domain",
    description: `Primary workspace tenant ${orgName}.`,
  });
  pushEdge("hub-org", "org-workspace", "tenant");

  if (user?.team_name && user.team_name !== "public") {
    pushNode({
      id: "org-team",
      label: user.team_name,
      subtitle: "Team",
      category: "people",
      weight: 4,
      provenance: "User Profile",
      description: `Assigned team: ${user.team_name}.`,
    });
    pushEdge("user-root", "org-team", "team member");
  }

  for (const grp of groups.slice(0, 12)) {
    const id = `grp-${grp.id}`;
    pushNode({
      id,
      label: grp.name,
      subtitle: "Access Group",
      category: "organisation",
      weight: 3,
      provenance: "Permission Groups",
      description: `Shared access & resource permissions via ${grp.name}.`,
    });
    pushEdge("hub-org", id, "member of");
  }

  // Topics & Expertise Hub (Agents + Models)
  pushNode({
    id: "hub-topics",
    label: `Agents & Models (${agents.length + modelShares.length})`,
    subtitle: "AI Capabilities",
    category: "topics",
    isHub: true,
    weight: 6,
    provenance: "Workspace Assistants & LLMs",
    description: "Specialized GPTs/Agents and language models active in your workspace.",
    href: "/app/agents",
  });
  pushEdge("user-root", "hub-topics", "collaborates with");

  for (const ms of modelShares.slice(0, 4)) {
    const id = `model-${ms.model}`;
    pushNode({
      id,
      label: ms.model,
      subtitle: `${ms.pct}% of sessions`,
      category: "topics",
      weight: 5,
      provenance: "LLM Usage Telemetry",
      description: `Model used across ${ms.count} workspace conversation(s).`,
      href: "/app",
    });
    pushEdge("hub-topics", id, "routes to");
    pushEdge("user-root", id, "queries");
  }

  for (const agent of agents.slice(0, 8)) {
    const id = `agent-${agent.id}`;
    pushNode({
      id,
      label: agent.name,
      subtitle: "Agent",
      category: "topics",
      weight: 4,
      provenance: "Agents Registry (/api/persona)",
      description: agent.description || `Custom AI assistant "${agent.name}".`,
      href: `/app?agentId=${agent.id}`,
    });
    pushEdge("hub-topics", id, "agent");
  }

  // Projects & Work Hub
  const activeWorkCount = projects.length + Math.min(chatSessions.length, 8);
  pushNode({
    id: "hub-work",
    label: `Projects & Work (${activeWorkCount})`,
    subtitle: "Notebooks & Chats",
    category: "projects",
    isHub: true,
    weight: 6,
    provenance: "Projects & Chat History",
    description: "Active workspace notebooks and recent problem-solving sessions.",
    href: "/app",
  });
  pushEdge("user-root", "hub-work", "works on");

  for (const project of projects.slice(0, 8)) {
    const id = `proj-${project.id}`;
    pushNode({
      id,
      label: project.name,
      subtitle: "Project Notebook",
      category: "projects",
      weight: 5,
      provenance: "Workspace Projects (/api/user/projects)",
      description: project.description || `Project notebook "${project.name}".`,
      href: `/app?projectId=${project.id}`,
    });
    pushEdge("hub-work", id, "owns project");
    pushEdge("user-root", id, "leads");
  }

  for (const chat of chatSessions.slice(0, 8)) {
    const label = chat.name?.trim() || "Untitled conversation";
    const id = `chat-${chat.id}`;
    pushNode({
      id,
      label: label.length > 34 ? `${label.slice(0, 32)}…` : label,
      subtitle: "Chat Topic",
      category: "projects",
      weight: 3,
      provenance: "Recent Conversations",
      description: `Conversation "${label}" (${new Date(chat.time_created).toLocaleDateString()}).`,
      href: `/app?chatId=${chat.id}`,
    });
    if (chat.project_id && seenIds.has(`proj-${chat.project_id}`)) {
      pushEdge(`proj-${chat.project_id}`, id, "contains thread");
    } else {
      pushEdge("hub-work", id, "discussed");
    }
  }

  // Preferences & Memory Hub
  const memories = user?.personalization?.memories ?? [];
  const prefCount =
    memories.length +
    (user?.personalization?.user_preferences?.trim() ? 1 : 0) +
    (user?.preferences?.default_app_mode ? 1 : 0);

  pushNode({
    id: "hub-prefs",
    label: `Preferences (${prefCount})`,
    subtitle: user?.personalization?.use_memories !== false ? "Learning Active" : "Learning Paused",
    category: "preferences",
    isHub: true,
    weight: 5,
    provenance: "Personalization & Memories",
    description: "Remembered facts, tone instructions, and AI behavior preferences.",
    href: "/app/settings/chat-preferences",
  });
  pushEdge("user-root", "hub-prefs", "remembers");

  if (user?.personalization?.user_preferences?.trim()) {
    pushNode({
      id: "pref-style",
      label: "Custom Instructions",
      subtitle: user.personalization.user_preferences.trim().slice(0, 36),
      category: "preferences",
      weight: 4,
      provenance: "Chat Preferences",
      description: user.personalization.user_preferences.trim(),
      href: "/app/settings/chat-preferences",
    });
    pushEdge("hub-prefs", "pref-style", "style rule");
  }

  if (user?.preferences?.default_app_mode) {
    pushNode({
      id: "pref-mode",
      label: `Mode: ${user.preferences.default_app_mode}`,
      subtitle: user.preferences.theme_preference ? `Theme: ${user.preferences.theme_preference}` : "Default App Mode",
      category: "preferences",
      weight: 3,
      provenance: "Workspace Preferences",
      description: `Default app interaction mode set to ${user.preferences.default_app_mode}.`,
      href: "/app/settings/account",
    });
    pushEdge("hub-prefs", "pref-mode", "configured");
  }

  memories.slice(0, 10).forEach((mem, idx) => {
    const id = `mem-${mem.path || idx}`;
    pushNode({
      id,
      label: mem.content.length > 34 ? `${mem.content.slice(0, 32)}…` : mem.content,
      subtitle: "Saved Memory",
      category: "preferences",
      weight: 4,
      provenance: "Personal Memory Store",
      description: mem.content,
      href: "/app/settings/chat-preferences",
    });
    pushEdge("hub-prefs", id, "memory");
  });

  // Files & Sources Hub
  if (recentFiles.length > 0) {
    pushNode({
      id: "hub-files",
      label: `Library Files (${recentFiles.length})`,
      subtitle: "Uploaded Sources",
      category: "files",
      isHub: true,
      weight: 5,
      provenance: "Library & Files",
      description: "Documents and files uploaded to enrich grounded AI responses.",
    });
    pushEdge("user-root", "hub-files", "grounded in");

    for (const file of recentFiles.slice(0, 8)) {
      const id = `file-${file.id}`;
      pushNode({
        id,
        label: file.name.length > 30 ? `${file.name.slice(0, 28)}…` : file.name,
        subtitle: file.file_type || "Document",
        category: "files",
        weight: 3,
        provenance: "User File Library",
        description: `Uploaded document "${file.name}".`,
      });
      pushEdge("hub-files", id, "source document");
    }
  }

  return { nodes, edges };
}
