export interface InsightsTimePoint {
  date: string;
  tokens: number;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  requests: number;
  errors: number;
  likes: number;
  dislikes: number;
}

export interface InsightsOverviewResponse {
  kpis: {
    active_users: {
      value: number;
      previous: number;
      delta_pct: number | null;
      total_seats: number;
      adoption_pct: number;
    };
    total_requests: {
      value: number;
      previous: number;
      delta_pct: number | null;
      sessions: number;
    };
    total_tokens: {
      value: number;
      previous: number;
      delta_pct: number | null;
      input_tokens: number;
      output_tokens: number;
      cached_tokens: number;
    };
    total_cost_usd: {
      value: number;
      previous: number;
      delta_pct: number | null;
    };
    satisfaction: {
      value: number;
      previous: number;
      delta_pct: number | null;
      likes: number;
      dislikes: number;
      grounded_rate_pct: number;
    };
    reliability: {
      value: number;
      previous: number;
      delta_pct: number | null;
      failed_requests: number;
      avg_latency_ms: number | null;
      p95_latency_ms: number | null;
    };
  };
  time_series: InsightsTimePoint[];
  models: {
    model: string;
    requests: number;
    tokens: number;
    cost_usd: number;
    errors: number;
    avg_latency_ms: number | null;
  }[];
  top_users: {
    user_id: string;
    name: string;
    email: string;
    requests: number;
    tokens: number;
    cost_usd: number;
  }[];
  departments: {
    department: string;
    requests: number;
    tokens: number;
    cost_usd: number;
  }[];
  negative_reasons: { reason: string; count: number }[];
  recent_negative_feedback: {
    reason: string;
    comment: string;
    model: string;
    timestamp: string;
  }[];
  project_activity: {
    active_projects: number;
    project_sessions: number;
    project_replies: number;
    grounded_rate_pct: number;
  };
  agent_activity: {
    scheduled_workflows: number;
    total_runs: number;
    succeeded_runs: number;
    failed_runs: number;
    pending_reviews: number;
  };
  activity_calendar: { date: string; count: number }[];
  work_hours_matrix: number[][];
  recent_audit_activity: {
    type: string;
    actor: string;
    subject: string;
    status: string;
    detail: string;
    timestamp: string;
  }[];
  filter_options: {
    groups: { id: number; name: string }[];
    users: { id: string; name: string; email: string }[];
    models: string[];
  };
}

export interface InsightsAnalyticsResponse {
  summary: {
    total_calls: number;
    failed_calls: number;
    failure_rate_pct: number;
    total_cost_usd: number;
    affected_users: number;
    avg_tokens_per_request: number;
    avg_latency_ms: number | null;
    p95_latency_ms: number | null;
    avg_ttft_ms: number | null;
    grounded_rate_pct: number;
  };
  failed_calls_by_model: {
    model: string;
    reason: string;
    count: number;
    users: number;
    last_seen: string | null;
    last_message: string;
  }[];
  connectors: {
    id: number;
    name: string;
    source: string;
    status: string;
    in_error: boolean;
    docs_indexed: number;
    last_synced: string | null;
  }[];
  top_agents: {
    persona_id: number;
    name: string;
    messages: number;
    tokens: number;
    cost_usd: number;
    unique_users: number;
  }[];
  people: {
    user_id: string;
    name: string;
    email: string;
    requests: number;
    tokens: number;
    cost_usd: number;
    favorite_model: string;
    satisfaction_pct: number | null;
    last_active: string | null;
  }[];
  observability: {
    langfuse_configured: boolean;
    langfuse_host: string;
    braintrust_configured: boolean;
  };
}

export interface InsightsSpendingResponse {
  mtd_spend_usd: number;
  mtd_tokens: number;
  monthly_cap_usd: number | null;
  projected_month_end_usd: number;
  budget_caps: {
    id: string;
    scope_type: string;
    scope_key: string;
    scope_label: string;
    monthly_limit_usd: number;
    monthly_token_limit: number | null;
    soft_threshold_pct: number;
    hard_stop: boolean;
    enabled: boolean;
    mtd_spend_usd: number;
    mtd_tokens: number;
    utilization_pct: number;
  }[];
  token_rate_limits: {
    id: number;
    scope: string;
    token_budget: number;
    period_hours: number;
    enabled: boolean;
  }[];
}

export interface InsightsAlertsResponse {
  live_signals: {
    error_rate_24h_pct: number;
    p95_latency_24h_ms: number;
    max_budget_utilization_pct: number;
    errored_connectors: number;
  };
  triggered_alerts: {
    rule_id: string;
    rule_name: string;
    metric: string;
    observed: number;
    threshold: number;
    channel: string;
    severity: "warning" | "critical";
  }[];
  rules: {
    id: string;
    name: string;
    metric: string;
    operator: string;
    threshold: number;
    window_minutes: number;
    channel: string;
    target: string;
    enabled: boolean;
    last_triggered_at: string | null;
  }[];
}

export interface ProjectBrainsResponse {
  kpis: {
    pages_captured: {
      value: number;
      delta_pct: number | null;
      sparkline: number[];
    };
    projects_active: {
      value: number;
      total_projects: number;
    };
    preinject_calls: {
      value: number;
      delta_pct: number | null;
      sparkline: number[];
    };
    hit_rate_pct: {
      value: number;
      delta_pct: number | null;
      sparkline: number[];
    };
    synthesis_tokens: {
      value: number;
      delta_pct: number | null;
      sparkline: number[];
    };
  };
  pages_per_day: { date: string; count: number }[];
  retrieval_efficacy: {
    preinject_calls: number;
    calls_with_hit: number;
    hit_rate_pct: number;
    avg_hits_per_call: number;
    context_tokens_sent: number;
    synthesis_tokens_returned: number;
  };
  brain_events_mix: { event: string; count: number }[];
  projects: {
    id: number;
    name: string;
    owner_name: string;
    pages: number;
    preinject: number;
    hit_rate_pct: number | null;
    search: number;
    tokens_out: number;
    last_capture: string | null;
    deleted_in_chat: boolean;
    no_captures_yet: boolean;
  }[];
}

export interface BrainSettingsState {
  user_brain_enabled: boolean;
  auto_capture_facts: boolean;
  preinject_persona_context: boolean;
  project_cross_sync: boolean;
  nightly_pass_enabled: boolean;
  memory_decay_enabled: boolean;
  dreaming_grace_period_days: number;
  updated_at: string;
}

export interface UserBrainsResponse {
  kpis: {
    active_users_with_brain: number;
    total_seats: number;
    pages: number;
    facts_learned: number;
    facts_in_window: number;
    cost_usd: number;
    acceptance_rate_pct: number;
  };
  settings: BrainSettingsState;
  events_over_time: { date: string; count: number }[];
  cost_per_day: { date: string; cost_usd: number }[];
  pages_by_kind: { kind: string; count: number }[];
  signals_by_source: { source: string; count: number }[];
  nightly_queue: {
    eligible_users: number;
    waiting: number;
    running: number;
    failed_last_7d: number;
  };
  nightly_passes: {
    id: string;
    started_at: string;
    mode: string;
    status: string;
    users_processed: number;
    pages_rewritten: number;
    pages_merged: number;
    pages_added: number;
    pages_archived: number;
    tokens_used: number;
    cost_usd: number;
  }[];
  people: {
    user_id: string;
    name: string;
    email: string;
    use_memories: boolean;
    pages: number;
    facts_learned: number;
    cost_usd: number;
    last_nightly: string | null;
    last_active: string | null;
  }[];
}
