// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAuthFetch, errorCode, refreshSession, run } from "@/lib/api/client";
import { getSession, setSession, type Session } from "@/lib/session";
import { installBrowserStorage } from "@/test/storage";

const BASE = "http://app.test";
const now = () => Math.floor(Date.now() / 1000);

function session(token: string, expiresIn = 3600): Session {
  return { access_token: token, refresh_token: `r-${token}`, expires_at: now() + expiresIn, aal: "aal1", mfa_factor_id: null };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

type Handler = (request: Request) => Response | Promise<Response>;

/** Replace fetch. Every call is recorded as a Request. */
function mockFetch(handler: Handler) {
  const calls: Request[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      calls.push(request.clone());
      return handler(request);
    }),
  );
  return calls;
}

const authOf = (request: Request) => request.headers.get("Authorization");

beforeEach(() => {
  vi.unstubAllGlobals();
  installBrowserStorage();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("errorCode", () => {
  it("uses the server's code", () => {
    expect(errorCode(409, { code: "ALREADY_MEMBER", message: "x" })).toBe("ALREADY_MEMBER");
  });

  it("names gateway errors and 401s without a body", () => {
    expect(errorCode(503, "<html>")).toBe("UNAVAILABLE");
    expect(errorCode(502, null)).toBe("UNAVAILABLE");
    expect(errorCode(401, undefined)).toBe("UNAUTHENTICATED");
    expect(errorCode(500, {})).toBe("UNKNOWN");
  });
});

describe("run", () => {
  it("returns data on success", async () => {
    const result = await run(Promise.resolve({ data: { a: 1 }, response: new Response(null, { status: 200 }) }));
    expect(result).toEqual({ ok: true, data: { a: 1 } });
  });

  it("returns the code on failure", async () => {
    const result = await run(Promise.resolve({ error: { code: "FORBIDDEN" }, response: new Response(null, { status: 403 }) }));
    expect(result).toEqual({ ok: false, status: 403, code: "FORBIDDEN" });
  });

  it("never throws", async () => {
    const result = await run(Promise.reject(new TypeError("Failed to fetch")));
    expect(result).toEqual({ ok: false, status: 0, code: "NETWORK" });
  });
});

describe("createAuthFetch", () => {
  const authFetch = createAuthFetch(BASE);

  it("sends no token to public routes", async () => {
    setSession(session("t1"));
    const calls = mockFetch(() => json(200, {}));
    await authFetch(new Request(`${BASE}/api/auth/login`, { method: "POST", body: "{}" }));
    await authFetch(new Request(`${BASE}/api/invites/check`, { method: "POST", body: "{}" }));
    expect(calls.map(authOf)).toEqual([null, null]);
  });

  it("adds the bearer token", async () => {
    setSession(session("t1"));
    const calls = mockFetch(() => json(200, {}));
    await authFetch(new Request(`${BASE}/api/me`));
    expect(authOf(calls[0]!)).toBe("Bearer t1");
  });

  it("sends no token when logged out", async () => {
    const calls = mockFetch(() => json(401, { code: "UNAUTHENTICATED" }));
    const response = await authFetch(new Request(`${BASE}/api/me`));
    expect(response.status).toBe(401);
    expect(calls).toHaveLength(1);
    expect(authOf(calls[0]!)).toBeNull();
  });

  it("refreshes after a 401 and retries once, with the body", async () => {
    setSession(session("old"));
    const calls = mockFetch(async (request) => {
      if (request.url.endsWith("/api/auth/refresh")) return json(200, session("new"));
      return authOf(request) === "Bearer new" ? json(200, { echoed: await request.text() }) : json(401, {});
    });
    const response = await authFetch(new Request(`${BASE}/api/join`, { method: "POST", body: '{"a":1}' }));
    expect(await response.json()).toEqual({ echoed: '{"a":1}' });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(["/api/join", "/api/auth/refresh", "/api/join"]);
    expect(await calls[1]!.json()).toEqual({ refresh_token: "r-old" });
    expect(getSession()?.access_token).toBe("new");
  });

  it("refreshes before the token expires", async () => {
    setSession(session("old", 30));
    const calls = mockFetch((request) =>
      request.url.endsWith("/api/auth/refresh") ? json(200, session("new")) : json(200, {}),
    );
    await authFetch(new Request(`${BASE}/api/me`));
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(["/api/auth/refresh", "/api/me"]);
    expect(authOf(calls[1]!)).toBe("Bearer new");
  });

  it("logs out when the refresh token is rejected", async () => {
    setSession(session("old"));
    mockFetch(() => json(401, { code: "UNAUTHENTICATED" }));
    const response = await authFetch(new Request(`${BASE}/api/me`));
    expect(response.status).toBe(401);
    expect(getSession()).toBeNull();
  });

  it("keeps the session when offline", async () => {
    setSession(session("old"));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(refreshSession(BASE)).resolves.toBeNull();
    expect(getSession()?.access_token).toBe("old");
  });

  it("shares one refresh between parallel requests", async () => {
    setSession(session("old"));
    const calls = mockFetch((request) => {
      if (request.url.endsWith("/api/auth/refresh")) return json(200, session("new"));
      return authOf(request) === "Bearer new" ? json(200, {}) : json(401, {});
    });
    await Promise.all([authFetch(new Request(`${BASE}/api/me`)), authFetch(new Request(`${BASE}/api/me`))]);
    expect(calls.filter((call) => call.url.endsWith("/api/auth/refresh"))).toHaveLength(1);
  });
});
