export type WorkflowMode = "simple" | "steps";

export type ScheduleFrequency =
  | "daily"
  | "weekdays"
  | "weekly"
  | "monthly"
  | "hourly"
  | "interval"
  | "custom";

export type WorkflowNodeType =
  | "start"
  | "agent_step"
  | "classify"
  | "condition"
  | "check"
  | "review"
  | "for_each"
  | "wait"
  | "action"
  | "search_knowledge"
  | "code"
  | "notify";

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  title: string;
  subtitle?: string;
  x: number;
  y: number;
  config: Record<string, any>;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
}

export interface WorkflowGraph {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface WorkflowRunStepTrace {
  node_id: string;
  title: string;
  type: string;
  status: string;
  output?: string;
  next_node_ids?: string[];
  started_at?: string;
  finished_at?: string;
}

export interface WorkflowRunSnapshot {
  id: string;
  workflow_id: string;
  persona_id: number;
  chat_session_id: string | null;
  trigger_source: "manual" | "scheduled" | "new_documents" | string;
  status:
    | "queued"
    | "running"
    | "awaiting_approval"
    | "succeeded"
    | "failed"
    | "rejected"
    | string;
  resolved_prompt: string | null;
  draft_output: string | null;
  step_trace: WorkflowRunStepTrace[];
  summary: string | null;
  error_message: string | null;
  started_at: string;
  finished_at: string | null;
}

export interface AgentWorkflowSnapshot {
  id: string | null;
  persona_id: number;
  mode: WorkflowMode;
  task_prompt: string;
  steps_json: WorkflowGraph | null;
  review_before_acting: boolean;
  schedule_enabled: boolean;
  schedule_frequency: ScheduleFrequency;
  schedule_hour: number;
  schedule_minute: number;
  schedule_weekdays: number[];
  schedule_day_of_month: number | null;
  schedule_interval_minutes: number | null;
  schedule_cron: string | null;
  schedule_timezone: string;
  human_readable_schedule: string;
  next_run_at: string | null;
  next_runs: string[];
  trigger_on_new_docs: boolean;
  new_docs_config: {
    document_set_ids?: number[];
    debounce_minutes?: number;
    last_checked_at?: string;
  } | null;
  catalog_template_id: string | null;
  last_run_at: string | null;
  recent_runs: WorkflowRunSnapshot[];
}

export interface AgentWorkflowUpsertPayload {
  mode: WorkflowMode;
  task_prompt: string;
  steps_json: WorkflowGraph | null;
  review_before_acting: boolean;
  schedule_enabled: boolean;
  schedule_frequency: ScheduleFrequency;
  schedule_hour: number;
  schedule_minute: number;
  schedule_weekdays: number[];
  schedule_day_of_month: number | null;
  schedule_interval_minutes: number | null;
  schedule_cron: string | null;
  schedule_timezone: string;
  trigger_on_new_docs: boolean;
  new_docs_config: {
    document_set_ids?: number[];
    debounce_minutes?: number;
  } | null;
  catalog_template_id?: string | null;
}

export interface SchedulePreviewPayload {
  schedule_frequency: ScheduleFrequency;
  schedule_hour: number;
  schedule_minute: number;
  schedule_weekdays: number[];
  schedule_day_of_month: number | null;
  schedule_interval_minutes: number | null;
  schedule_cron: string | null;
  schedule_timezone: string;
}

export interface SchedulePreviewResponse {
  cron_expression: string;
  human_readable: string;
  next_runs: string[];
}

export interface AgentWorkflowSummaryItem {
  persona_id: number;
  mode: string;
  schedule_enabled: boolean;
  human_readable_schedule: string | null;
  next_run_at: string | null;
  trigger_on_new_docs: boolean;
  review_before_acting: boolean;
  last_run_status: string | null;
  last_run_at: string | null;
  last_chat_session_id: string | null;
}

export interface CatalogDepartmentInfo {
  id: string;
  label: string;
  dot: string;
  count: number;
}

export interface CatalogTemplate {
  id: string;
  name: string;
  description: string;
  department: string;
  industries: string[];
  works_with: string[];
  system_prompt: string;
  task_prompt: string;
  starter_messages: string[];
  workflow_mode: WorkflowMode;
  steps_json: WorkflowGraph;
  review_before_acting: boolean;
  default_schedule: {
    enabled: boolean;
    frequency: ScheduleFrequency;
    hour: number;
    minute: number;
    weekdays: number[];
  };
  recommended_tools: string[];
}

export interface WorkflowQuickTemplate {
  id: string;
  name: string;
  description: string;
  mode: WorkflowMode;
  task_prompt: string;
  review_before_acting: boolean;
  steps_json: WorkflowGraph;
}

export interface CatalogResponse {
  total: number;
  industries: string[];
  departments: CatalogDepartmentInfo[];
  works_with: { id: string; label: string }[];
  templates: CatalogTemplate[];
  quick_templates: WorkflowQuickTemplate[];
}
