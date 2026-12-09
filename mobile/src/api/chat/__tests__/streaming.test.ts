import { describe, expect, it, jest } from "@jest/globals";

jest.mock("@/api/auth/tokenStore", () => ({
  getToken: jest.fn(),
  setToken: jest.fn(),
}));
jest.mock("@/api/config", () => ({
  getBaseUrl: () => "https://example.invalid",
}));

import { parseStreamLine } from "@/api/chat/streaming";

describe("parseStreamLine", () => {
  it("extracts session id, message ids, deltas, reasoning, citations, and stop", () => {
    const onSessionId = jest.fn();
    const onMessageIds = jest.fn();
    const onDelta = jest.fn();
    const onReasoningDelta = jest.fn();
    const onDocuments = jest.fn();
    const onCitation = jest.fn();
    const onError = jest.fn();
    const onDone = jest.fn();

    const cb = {
      onSessionId,
      onMessageIds,
      onDelta,
      onReasoningDelta,
      onDocuments,
      onCitation,
      onError,
      onDone,
    };

    parseStreamLine('{"chat_session_id":"sess-123"}', cb);
    parseStreamLine(
      '{"user_message_id":10,"reserved_assistant_message_id":11}',
      cb,
    );
    parseStreamLine(
      'data: {"placement":{"turn_index":0},"obj":{"type":"reasoning_delta","reasoning":"Thinking..."}}',
      cb,
    );
    parseStreamLine(
      '{"placement":{"turn_index":0},"obj":{"type":"message_start","final_documents":[{"document_id":"doc-1","semantic_identifier":"Handbook"}]}}',
      cb,
    );
    parseStreamLine(
      '{"placement":{"turn_index":0},"obj":{"type":"message_delta","content":"Hello "}}',
      cb,
    );
    parseStreamLine(
      '{"placement":{"turn_index":0},"obj":{"type":"citation_info","citation_number":1,"document_id":"doc-1"}}',
      cb,
    );
    parseStreamLine(
      '{"placement":{"turn_index":0},"obj":{"type":"stop","stop_reason":"finished"}}',
      cb,
    );

    expect(onSessionId).toHaveBeenCalledWith("sess-123");
    expect(onMessageIds).toHaveBeenCalledWith({
      userMessageId: 10,
      assistantMessageId: 11,
    });
    expect(onReasoningDelta).toHaveBeenCalledWith("Thinking...");
    expect(onDocuments).toHaveBeenCalledWith([
      { document_id: "doc-1", semantic_identifier: "Handbook" },
    ]);
    expect(onDelta).toHaveBeenCalledWith("Hello ");
    expect(onCitation).toHaveBeenCalledWith(1, "doc-1");
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it("ignores blank lines, [DONE], and malformed JSON while surfacing stream errors", () => {
    const onError = jest.fn();
    const onDelta = jest.fn();

    parseStreamLine("", { onError, onDelta });
    parseStreamLine("data: [DONE]", { onError, onDelta });
    parseStreamLine("not-json", { onError, onDelta });
    parseStreamLine('{"error":"Rate limit exceeded"}', { onError, onDelta });

    expect(onDelta).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith("Rate limit exceeded");
  });
});
