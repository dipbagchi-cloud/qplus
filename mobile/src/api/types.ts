// Shared API response types (mirrors web's src/lib/types.ts).
//
// Mobile-local and deliberately minimal — only the fields the app renders. Do
// not mirror web's larger `User` type. If web later shares a DTO for one of
// these via @onyx-ai/shared, reuse that instead (policy: extract-on-proven-reuse).
// Mirrors the backend UserRole enum (backend/onyx/auth/schemas.py) exactly — all
// 7 members. slack_user / ext_perm_user are non-web-login roles unlikely to reach
// a mobile session, but the type must not claim values the API can return are
// impossible (apiFetch casts the response without runtime validation).
export type UserRole =
  | "limited"
  | "basic"
  | "admin"
  | "curator"
  | "global_curator"
  | "slack_user"
  | "ext_perm_user";

export interface CurrentUser {
  id: string;
  email: string;
  role: UserRole;
  is_active: boolean;
}

// Mirrors the backend AuthType enum (backend/onyx/configs/constants.py).
// `cloud` = Google OAuth + basic email/password.
export type AuthType = "basic" | "google_oauth" | "oidc" | "saml" | "cloud";

// Mirrors AuthTypeResponse (backend/onyx/server/manage/models.py) — only the
// fields the mobile auth flow reads. Returned by the public `GET /api/auth/type`.
export interface AuthTypeMetadata {
  auth_type: AuthType;
  requires_verification: boolean;
  anonymous_user_enabled?: boolean | null;
  password_min_length: number;
  has_users: boolean;
  oauth_enabled: boolean;
}

export type MessageType = "user" | "assistant" | "system";

export interface SavedSearchDoc {
  document_id: string;
  semantic_identifier?: string | null;
  link?: string | null;
  source_type?: string | null;
  blurb?: string | null;
}

export interface ChatSessionDetails {
  id: string;
  name: string | null;
  persona_id: number | null;
  time_created: string;
  time_updated: string;
  shared_status: string;
  current_alternate_model: string | null;
  current_temperature_override: number | null;
}

export interface ChatSessionsResponse {
  sessions: ChatSessionDetails[];
  has_more: boolean;
}

export interface ChatMessageDetail {
  chat_session_id?: string | null;
  message_id: number;
  parent_message: number | null;
  latest_child_message: number | null;
  message: string;
  reasoning_tokens?: string | null;
  message_type: MessageType;
  context_docs?: SavedSearchDoc[] | null;
  citations?: Record<number, string> | null;
  time_sent: string;
  error?: string | null;
  current_feedback?: "like" | "dislike" | null;
  model_display_name?: string | null;
}

export interface ChatSessionDetailResponse {
  chat_session_id: string;
  description: string | null;
  persona_id: number | null;
  persona_name: string | null;
  personal_icon_name: string | null;
  messages: ChatMessageDetail[];
  time_created: string;
  shared_status: string;
  current_alternate_model: string | null;
  current_temperature_override: number | null;
  deleted: boolean;
}

export interface LLMOverride {
  model_provider: string;
  model_version: string;
  temperature?: number | null;
}

export interface ChatSessionCreationRequest {
  persona_id?: number;
  description?: string | null;
  project_id?: number | null;
}

export interface SendMessageRequest {
  message: string;
  chat_session_id?: string | null;
  chat_session_info?: ChatSessionCreationRequest | null;
  parent_message_id?: number | null;
  llm_override?: LLMOverride | null;
  deep_research?: boolean;
  stream?: boolean;
  include_citations?: boolean;
}

export interface StarterMessage {
  name: string;
  message: string;
}

export interface MinimalPersonaSnapshot {
  id: number;
  name: string;
  description: string;
  starter_messages?: StarterMessage[] | null;
  icon_name?: string | null;
  is_featured?: boolean;
  builtin_persona?: boolean;
}

export interface UserProjectSnapshot {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  instructions?: string | null;
  chat_sessions: ChatSessionDetails[];
}

export interface ModelConfigurationView {
  id?: number | null;
  name: string;
  is_visible: boolean;
  max_input_tokens?: number | null;
  supports_image_input: boolean;
  supports_reasoning?: boolean;
  is_recommended_default?: boolean;
  display_name?: string | null;
  custom_display_name?: string | null;
  provider_display_name?: string | null;
}

export interface LLMProviderDescriptor {
  id: number;
  name: string | null;
  provider: string;
  provider_display_name: string;
  model_configurations: ModelConfigurationView[];
}

export interface DefaultModel {
  provider_id: number;
  model_name: string;
}

export interface LLMProviderResponse {
  providers: LLMProviderDescriptor[];
  default_text?: DefaultModel | null;
  default_vision?: DefaultModel | null;
}
