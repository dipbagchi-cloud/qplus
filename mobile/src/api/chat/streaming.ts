import { getToken } from "@/api/auth/tokenStore";
import { getBaseUrl } from "@/api/config";
import { ApiError } from "@/api/errors";
import type { SavedSearchDoc, SendMessageRequest } from "@/api/types";

export interface StreamCallbacks {
  onSessionId?: (chatSessionId: string) => void;
  onMessageIds?: (ids: {
    userMessageId?: number | null;
    assistantMessageId?: number | null;
  }) => void;
  onDelta?: (content: string) => void;
  onReasoningDelta?: (reasoning: string) => void;
  onDocuments?: (docs: SavedSearchDoc[]) => void;
  onCitation?: (citationNumber: number, documentId: string) => void;
  onError?: (errorMessage: string) => void;
  onDone?: () => void;
}

/**
 * Parse a single NDJSON or SSE line emitted by `/api/chat/send-chat-message`
 * and dispatch it to `callbacks`. Exported for unit testing.
 */
export function parseStreamLine(rawLine: string, callbacks: StreamCallbacks): void {
  const trimmed = rawLine.trim();
  if (!trimmed) return;

  const jsonText = trimmed.startsWith("data:")
    ? trimmed.slice(5).trim()
    : trimmed;
  if (!jsonText || jsonText === "[DONE]") return;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonText) as Record<string, unknown>;
  } catch {
    return;
  }

  if (typeof parsed.chat_session_id === "string" && !("obj" in parsed)) {
    callbacks.onSessionId?.(parsed.chat_session_id);
  }

  if (typeof parsed.reserved_assistant_message_id === "number") {
    callbacks.onMessageIds?.({
      userMessageId:
        typeof parsed.user_message_id === "number"
          ? parsed.user_message_id
          : null,
      assistantMessageId: parsed.reserved_assistant_message_id,
    });
    return;
  }

  if (typeof parsed.error === "string") {
    callbacks.onError?.(parsed.error);
    return;
  }

  const obj = parsed.obj as Record<string, unknown> | undefined;
  if (!obj || typeof obj.type !== "string") return;

  switch (obj.type) {
    case "message_start": {
      if (Array.isArray(obj.final_documents)) {
        callbacks.onDocuments?.(obj.final_documents as SavedSearchDoc[]);
      }
      break;
    }
    case "message_delta": {
      if (typeof obj.content === "string") {
        callbacks.onDelta?.(obj.content);
      }
      break;
    }
    case "reasoning_delta": {
      if (typeof obj.reasoning === "string") {
        callbacks.onReasoningDelta?.(obj.reasoning);
      }
      break;
    }
    case "search_tool_documents_delta": {
      if (Array.isArray(obj.documents)) {
        callbacks.onDocuments?.(obj.documents as SavedSearchDoc[]);
      }
      break;
    }
    case "citation_info": {
      if (
        typeof obj.citation_number === "number" &&
        typeof obj.document_id === "string"
      ) {
        callbacks.onCitation?.(obj.citation_number, obj.document_id);
      }
      break;
    }
    case "error": {
      const msg =
        typeof obj.error === "string"
          ? obj.error
          : "Generation failed on the server.";
      callbacks.onError?.(msg);
      break;
    }
    case "stop": {
      callbacks.onDone?.();
      break;
    }
    default:
      break;
  }
}

export interface StreamHandle {
  abort: () => void;
  done: Promise<void>;
}

/**
 * Stream a chat message using XMLHttpRequest progressive `onprogress` so it
 * works identically on React Native iOS/Android (Hermes) and Web.
 */
export function sendChatMessageStream(
  payload: SendMessageRequest,
  callbacks: StreamCallbacks,
): StreamHandle {
  const xhr = new XMLHttpRequest();
  let aborted = false;

  const done = (async () => {
    const token = await getToken();
    if (aborted) return;

    const url = `${getBaseUrl()}/api/chat/send-chat-message`;
    await new Promise<void>((resolve, reject) => {
      let processedLength = 0;
      let remainder = "";

      function drainResponseText(flushRemainder: boolean) {
        const text = xhr.responseText ?? "";
        if (text.length <= processedLength && !flushRemainder) return;

        const chunk = text.slice(processedLength);
        processedLength = text.length;
        const combined = remainder + chunk;
        const lines = combined.split(/\r?\n/);
        remainder = flushRemainder ? "" : (lines.pop() ?? "");

        for (const line of lines) {
          parseStreamLine(line, callbacks);
        }
        if (flushRemainder && remainder.trim().length > 0) {
          parseStreamLine(remainder, callbacks);
          remainder = "";
        }
      }

      xhr.open("POST", url, true);
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.setRequestHeader("Accept", "text/event-stream");
      if (token) {
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      }

      xhr.onprogress = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          drainResponseText(false);
        }
      };

      xhr.onload = () => {
        if (xhr.status < 200 || xhr.status >= 300) {
          let detail: string | undefined;
          try {
            const errJson = JSON.parse(xhr.responseText) as Record<
              string,
              unknown
            >;
            detail =
              (typeof errJson.detail === "string" && errJson.detail) ||
              (typeof errJson.message === "string" && errJson.message) ||
              undefined;
          } catch {
            detail = undefined;
          }
          reject(new ApiError({ status: xhr.status, detail }));
          return;
        }
        drainResponseText(true);
        callbacks.onDone?.();
        resolve();
      };

      xhr.onerror = () => {
        reject(new Error("Network request failed while streaming response."));
      };

      xhr.onabort = () => {
        resolve();
      };

      xhr.send(JSON.stringify({ ...payload, stream: true }));
    });
  })();

  return {
    abort: () => {
      aborted = true;
      xhr.abort();
    },
    done,
  };
}
