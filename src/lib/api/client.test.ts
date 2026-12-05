// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createApi, createAuthFetch, errorCode, refreshSession, run } from "@/lib/api/client";
import { getInviteToken, saveInviteToken } from "@/lib/invite";
import { meEpoch } from "@/lib/me-reload";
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

  it("sends nothing offline, and run() answers NETWORK at once (CR-29)", async () => {
    setSession(session("t1"));
    const calls = mockFetch(() => json(200, {}));
    vi.stubGlobal("navigator", { onLine: false });
    const answer = await run(createApi(BASE).GET("/api/me"));
    expect(answer).toEqual({ ok: false, status: 0, code: "NETWORK" });
    await expect(authFetch(new Request(`${BASE}/api/auth/login`, { method: "POST", body: "{}" }))).rejects.toThrow();
    expect(calls).toEqual([]);

    vi.stubGlobal("navigator", { onLine: true });
    await authFetch(new Request(`${BASE}/api/me`));
    expect(calls).toHaveLength(1);
  });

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

  it("leaves a caller's own token alone", async () => {
    setSession(session("stored"));
    const calls = mockFetch(() => json(200, {}));
    const headers = { Authorization: "Bearer pending" };
    await authFetch(new Request(`${BASE}/api/auth/mfa/verify`, { method: "POST", body: "{}", headers }));
    expect(calls.map(authOf)).toEqual(["Bearer pending"]);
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

  it("forgets the person's guest links when the session ends, but keeps an invite", async () => {
    setSession(session("old"));
    localStorage.setItem("valet.guestLinks", JSON.stringify({ p1: { token: "t", expires: "2099-01-01T00:00:00Z" } }));
    saveInviteToken("tok");
    mockFetch(() => json(401, { code: "UNAUTHENTICATED" }));
    await authFetch(new Request(`${BASE}/api/me`));
    expect(localStorage.getItem("valet.guestLinks")).toBeNull();
    expect(getInviteToken()).toBe("tok");
  });

  it("keeps the person's guest links when the refresh fails for now", async () => {
    setSession(session("old", -10));
    localStorage.setItem("valet.guestLinks", "{}");
    mockFetch(() => json(503, { code: "UNAVAILABLE" }));
    await authFetch(new Request(`${BASE}/api/me`));
    expect(localStorage.getItem("valet.guestLinks")).toBe("{}");
  });

  it("keeps the session when offline", async () => {
    setSession(session("old"));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(refreshSession(BASE)).resolves.toEqual({ kind: "failed" });
    expect(getSession()?.access_token).toBe("old");
  });

  // CR-3: a refresh that fails for a passing reason must never log out.
  const refreshFailures: [string, Handler][] = [
    ["503", () => json(503, { code: "UNAVAILABLE" })],
    ["502 without a body", () => new Response("<html>", { status: 502 })],
    ["429", () => json(429, { code: "RATE_LIMITED" })],
    [
      "a thrown fetch",
      () => {
        throw new TypeError("Failed to fetch");
      },
    ],
  ];

  it.each(refreshFailures)("keeps an expired session when the refresh answers %s", async (_name, failure) => {
    setSession(session("old", -10));
    const calls = mockFetch((request) => (request.url.endsWith("/api/auth/refresh") ? failure(request) : json(200, {})));
    const response = await authFetch(new Request(`${BASE}/api/me`));
    // The dead token is never sent, and the answer reads as an outage, not a logout.
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(["/api/auth/refresh"]);
    expect(response.status).toBe(503);
    expect(await run(Promise.resolve({ error: await response.json(), response }))).toMatchObject({ code: "UNAVAILABLE" });
    expect(getSession()?.access_token).toBe("old");
  });

  it("still sends a token that hasn't expired when the early refresh fails", async () => {
    setSession(session("old", 30));
    const calls = mockFetch((request) =>
      request.url.endsWith("/api/auth/refresh") ? json(503, { code: "UNAVAILABLE" }) : json(200, {}),
    );
    const response = await authFetch(new Request(`${BASE}/api/me`));
    expect(response.status).toBe(200);
    expect(authOf(calls[1]!)).toBe("Bearer old");
  });

  it("answers an outage when the server's 401 can't be refreshed for now", async () => {
    setSession(session("old"));
    mockFetch((request) =>
      request.url.endsWith("/api/auth/refresh") ? json(429, { code: "RATE_LIMITED" }) : json(401, {}),
    );
    const response = await authFetch(new Request(`${BASE}/api/me`));
    expect(response.status).toBe(503);
    expect(getSession()?.access_token).toBe("old");
  });

  it("logs out an expired session whose refresh token is rejected", async () => {
    setSession(session("old", -10));
    const calls = mockFetch(() => json(401, { code: "UNAUTHENTICATED" }));
    const response = await authFetch(new Request(`${BASE}/api/me`));
    expect(response.status).toBe(401);
    expect(calls).toHaveLength(1);
    expect(getSession()).toBeNull();
  });

  it("uses the session another tab refreshed while this one waited", async () => {
    setSession(session("old", -10));
    const calls = mockFetch(() => json(200, session("mine")));
    let release = () => {};
    let granted = () => {};
    const held = new Promise<void>((resolve) => (granted = resolve));
    // The other tab holds the lock and refreshes.
    const other = navigator.locks.request("valet-refresh", () => {
      granted();
      return new Promise<void>((resolve) => (release = resolve));
    });
    await held;
    const pending = refreshSession(BASE);
    setSession(session("theirs"));
    release();
    await other;
    const outcome = await pending;
    expect(outcome.kind === "session" && outcome.session.access_token).toBe("theirs");
    expect(calls).toHaveLength(0);
  });

  it("refreshes without Web Locks", async () => {
    vi.stubGlobal("navigator", undefined);
    setSession(session("old", -10));
    const calls = mockFetch((request) =>
      request.url.endsWith("/api/auth/refresh") ? json(200, session("new")) : json(200, {}),
    );
    await Promise.all([authFetch(new Request(`${BASE}/api/me`)), authFetch(new Request(`${BASE}/api/me`))]);
    expect(calls.filter((call) => call.url.endsWith("/api/auth/refresh"))).toHaveLength(1);
    expect(getSession()?.access_token).toBe("new");
  });

  // CR-8: a suspension shows as the right screen, not as an error on every screen.
  it("asks for /api/me again when an answer says the person's access changed", async () => {
    setSession(session("t1"));
    const before = meEpoch();
    mockFetch(() => json(403, { code: "NOT_ACTIVE_MEMBER" }));
    const response = await authFetch(new Request(`${BASE}/api/search`));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ code: "NOT_ACTIVE_MEMBER" });
    expect(meEpoch()).toBe(before + 1);
  });

  it("doesn't for other refusals", async () => {
    setSession(session("t1"));
    const before = meEpoch();
    mockFetch(() => json(409, { code: "SPOT_TAKEN" }));
    await authFetch(new Request(`${BASE}/api/bookings`, { method: "POST", body: "{}" }));
    mockFetch(() => new Response("<html>", { status: 403 }));
    await authFetch(new Request(`${BASE}/api/search`));
    expect(meEpoch()).toBe(before);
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
