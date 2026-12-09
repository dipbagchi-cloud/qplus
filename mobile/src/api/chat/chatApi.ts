import { apiFetch } from "@/api/client";
import type {
  ChatSessionCreationRequest,
  ChatSessionDetailResponse,
  ChatSessionsResponse,
} from "@/api/types";

export function fetchChatSessions(params?: {
  projectId?: number | null;
  onlyNonProjectChats?: boolean;
  pageSize?: number;
  signal?: AbortSignal;
}): Promise<ChatSessionsResponse> {
  const query = new URLSearchParams();
  query.set(
    "only_non_project_chats",
    String(params?.onlyNonProjectChats ?? false),
  );
  query.set("page_size", String(params?.pageSize ?? 50));
  if (params?.projectId != null) {
    query.set("project_id", String(params.projectId));
  }
  return apiFetch<ChatSessionsResponse>(
    `/api/chat/get-user-chat-sessions?${query.toString()}`,
    { signal: params?.signal },
  );
}

export function fetchChatSession(
  sessionId: string,
  signal?: AbortSignal,
): Promise<ChatSessionDetailResponse> {
  return apiFetch<ChatSessionDetailResponse>(
    `/api/chat/get-chat-session/${encodeURIComponent(sessionId)}`,
    { signal },
  );
}

export function createChatSession(
  body: ChatSessionCreationRequest,
): Promise<{ chat_session_id: string }> {
  return apiFetch<{ chat_session_id: string }>("/api/chat/create-chat-session", {
    method: "POST",
    body,
  });
}

export function renameChatSession(
  chatSessionId: string,
  name: string | null,
): Promise<{ new_name: string }> {
  return apiFetch<{ new_name: string }>("/api/chat/rename-chat-session", {
    method: "PUT",
    body: { chat_session_id: chatSessionId, name },
  });
}

export function deleteChatSession(sessionId: string): Promise<void> {
  return apiFetch<void>(
    `/api/chat/delete-chat-session/${encodeURIComponent(sessionId)}`,
    { method: "DELETE" },
  );
}

export function stopChatSession(sessionId: string): Promise<void> {
  return apiFetch<void>(
    `/api/chat/stop-chat-session/${encodeURIComponent(sessionId)}`,
    { method: "POST" },
  );
}

export function submitMessageFeedback(params: {
  chatMessageId: number;
  isPositive: boolean | null;
  feedbackText?: string | null;
}): Promise<void> {
  if (params.isPositive === null && !params.feedbackText) {
    return apiFetch<void>(
      `/api/chat/remove-chat-message-feedback?chat_message_id=${params.chatMessageId}`,
      { method: "DELETE" },
    );
  }
  return apiFetch<void>("/api/chat/create-chat-message-feedback", {
    method: "POST",
    body: {
      chat_message_id: params.chatMessageId,
      is_positive: params.isPositive,
      feedback_text: params.feedbackText ?? null,
    },
  });
}
