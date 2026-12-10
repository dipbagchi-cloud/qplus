import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("@/api/config", () => ({
  getBaseUrl: () => "https://example.qcore.local",
}));

jest.mock("@/api/auth/tokenStore", () => ({
  getToken: jest.fn<() => Promise<string | null>>().mockResolvedValue(null),
}));

import { apiFetch } from "@/api/client";

describe("apiFetch", () => {
  const mockFetch = jest.fn<
    (input: string, init?: RequestInit) => Promise<Response>
  >();

  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch as unknown as typeof fetch;
  });

  it("serializes URLSearchParams to string with form-urlencoded Content-Type", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () => JSON.stringify({ access_token: "tok", token_type: "bearer" }),
    } as unknown as Response);

    const form = new URLSearchParams();
    form.set("username", "alice@example.com");
    form.set("password", "s3cr3t");

    const result = await apiFetch<{ access_token: string }>(
      "/api/auth/mobile/login",
      {
        method: "POST",
        auth: false,
        body: form,
      },
    );

    expect(result.access_token).toBe("tok");
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://example.qcore.local/api/auth/mobile/login");
    expect(typeof init?.body).toBe("string");
    expect(init?.body).toBe("username=alice%40example.com&password=s3cr3t");
    const headers = init?.headers as Headers;
    expect(headers.get("Content-Type")).toBe(
      "application/x-www-form-urlencoded;charset=UTF-8",
    );
  });

  it("JSON-stringifies plain object bodies with application/json Content-Type", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () => JSON.stringify({ ok: true }),
    } as unknown as Response);

    await apiFetch("/api/test", {
      method: "POST",
      auth: false,
      body: { hello: "world" },
    });

    const [, init] = mockFetch.mock.calls[0];
    expect(init?.body).toBe('{"hello":"world"}');
    const headers = init?.headers as Headers;
    expect(headers.get("Content-Type")).toBe("application/json");
  });
});
