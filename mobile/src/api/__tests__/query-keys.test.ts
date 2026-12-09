import { describe, expect, it } from "@jest/globals";

import { QUERY_KEYS } from "@/api/query-keys";

describe("QUERY_KEYS", () => {
  it("scopes the current-user cache by server URL", () => {
    expect(QUERY_KEYS.me("https://one.example")).not.toEqual(
      QUERY_KEYS.me("https://two.example"),
    );
  });

  it("scopes chat sessions, personas, projects, and llm providers by server URL", () => {
    expect(QUERY_KEYS.chatSessions("https://one.example")).not.toEqual(
      QUERY_KEYS.chatSessions("https://two.example"),
    );
    expect(QUERY_KEYS.chatSession("https://one.example", "abc")).toEqual([
      "chat-session",
      "https://one.example",
      "abc",
    ]);
    expect(QUERY_KEYS.personas("https://one.example")).not.toEqual(
      QUERY_KEYS.personas("https://two.example"),
    );
    expect(QUERY_KEYS.projects("https://one.example")).not.toEqual(
      QUERY_KEYS.projects("https://two.example"),
    );
    expect(QUERY_KEYS.llmProviders("https://one.example")).not.toEqual(
      QUERY_KEYS.llmProviders("https://two.example"),
    );
  });
});
