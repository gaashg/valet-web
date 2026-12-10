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

/** A session hint. The name stands for the tokens in the cookies, which tests can't see. */
function session(name: string, expiresIn = 3600): Session {
  return { user_id: `u-${name}`, expires_at: now() + expiresIn, aal: "aal1", mfa_factor_id: null };
}

/** The session the cookies hold, as the fake server below sees them. */
let jar = "";

/** The server's refresh: rotates the cookies, and answers with the new hint. */
function refreshTo(name: string, expiresIn = 3600): Response {
  jar = name;
  return json(200, { ...session(name, expiresIn), access_token: null, refresh_token: null });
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
const modeOf = (request: Request) => request.headers.get("X-Session");
const pathOf = (request: Request) => new URL(request.url).pathname;

beforeEach(() => {
  vi.unstubAllGlobals();
  installBrowserStorage();
  jar = "";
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

  it("asks for the session in cookies on every call, and never sends a token itself", async () => {
    setSession(session("t1"));
    const calls = mockFetch(() => json(200, {}));
    await authFetch(new Request(`${BASE}/api/auth/login`, { method: "POST", body: "{}" }));
    await authFetch(new Request(`${BASE}/api/invites/check`, { method: "POST", body: "{}" }));
    await authFetch(new Request(`${BASE}/api/me`));
    expect(calls.map(modeOf)).toEqual(["cookie", "cookie", "cookie"]);
    expect(calls.map(authOf)).toEqual([null, null, null]);
  });

  it("leaves a caller's own token alone", async () => {
    setSession(session("stored"));
    const calls = mockFetch(() => json(200, {}));
    const headers = { Authorization: "Bearer pending" };
    await authFetch(new Request(`${BASE}/api/auth/mfa/verify`, { method: "POST", body: "{}", headers }));
    expect(calls.map(authOf)).toEqual(["Bearer pending"]);
    expect(calls.map(modeOf)).toEqual(["cookie"]);
  });

  it("just sends the request when logged out", async () => {
    const calls = mockFetch(() => json(401, { code: "UNAUTHENTICATED" }));
    const response = await authFetch(new Request(`${BASE}/api/me`));
    expect(response.status).toBe(401);
    expect(calls).toHaveLength(1);
  });

  it("refreshes after a 401 and retries once, with the body", async () => {
    setSession(session("old"));
    jar = "old";
    const calls = mockFetch(async (request) => {
      if (pathOf(request) === "/api/auth/refresh") return refreshTo("new");
      return jar === "new" ? json(200, { echoed: await request.text() }) : json(401, {});
    });
    const response = await authFetch(new Request(`${BASE}/api/join`, { method: "POST", body: '{"a":1}' }));
    expect(await response.json()).toEqual({ echoed: '{"a":1}' });
    expect(calls.map(pathOf)).toEqual(["/api/join", "/api/auth/refresh", "/api/join"]);
    // The refresh token is in its cookie: the body names none.
    expect(modeOf(calls[1]!)).toBe("cookie");
    expect(await calls[1]!.json()).toEqual({});
    expect(getSession()?.user_id).toBe("u-new");
  });

  it("refreshes before the access token expires", async () => {
    setSession(session("old", 30));
    const calls = mockFetch((request) => (pathOf(request) === "/api/auth/refresh" ? refreshTo("new") : json(200, {})));
    await authFetch(new Request(`${BASE}/api/me`));
    expect(calls.map(pathOf)).toEqual(["/api/auth/refresh", "/api/me"]);
    expect(getSession()?.user_id).toBe("u-new");
  });

  it("keeps no tokens, even from an answer that has them", async () => {
    setSession({ ...session("t1"), access_token: "a", refresh_token: "r" } as Session);
    const stored = JSON.parse(localStorage.getItem("valet.session") ?? "{}") as object;
    expect(Object.keys(stored).sort()).toEqual(["aal", "expires_at", "mfa_factor_id", "user_id"]);
  });

  it("moves a session kept before the cookies into them, before sending anything", async () => {
    const legacy = { access_token: "a.eyJzdWIiOiJ1LTEifQ.s", refresh_token: "r-legacy", expires_at: now() + 3600, aal: "aal1" };
    localStorage.setItem("valet.session", JSON.stringify(legacy));
    expect(getSession()?.user_id).toBe("u-1");
    const calls = mockFetch((request) => (pathOf(request) === "/api/auth/refresh" ? refreshTo("1") : json(200, {})));
    await authFetch(new Request(`${BASE}/api/me`));
    expect(calls.map(pathOf)).toEqual(["/api/auth/refresh", "/api/me"]);
    expect(await calls[0]!.json()).toEqual({ refresh_token: "r-legacy" });
    expect(authOf(calls[1]!)).toBeNull();
    expect(localStorage.getItem("valet.session")).not.toContain("r-legacy");
    // Moved once: the next call just goes.
    await authFetch(new Request(`${BASE}/api/me`));
    expect(calls.map(pathOf)).toEqual(["/api/auth/refresh", "/api/me", "/api/me"]);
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
    expect(getSession()?.user_id).toBe("u-old");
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
    // The dead session is never sent, and the answer reads as an outage, not a logout.
    expect(calls.map(pathOf)).toEqual(["/api/auth/refresh"]);
    expect(response.status).toBe(503);
    expect(await run(Promise.resolve({ error: await response.json(), response }))).toMatchObject({ code: "UNAVAILABLE" });
    expect(getSession()?.user_id).toBe("u-old");
  });

  it("still sends a session that hasn't expired when the early refresh fails", async () => {
    setSession(session("old", 30));
    const calls = mockFetch((request) =>
      request.url.endsWith("/api/auth/refresh") ? json(503, { code: "UNAVAILABLE" }) : json(200, {}),
    );
    const response = await authFetch(new Request(`${BASE}/api/me`));
    expect(response.status).toBe(200);
    expect(calls.map(pathOf)).toEqual(["/api/auth/refresh", "/api/me"]);
  });

  it("answers an outage when the server's 401 can't be refreshed for now", async () => {
    setSession(session("old"));
    mockFetch((request) =>
      request.url.endsWith("/api/auth/refresh") ? json(429, { code: "RATE_LIMITED" }) : json(401, {}),
    );
    const response = await authFetch(new Request(`${BASE}/api/me`));
    expect(response.status).toBe(503);
    expect(getSession()?.user_id).toBe("u-old");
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
    const calls = mockFetch(() => refreshTo("mine"));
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
    expect(outcome.kind === "session" && outcome.session.user_id).toBe("u-theirs");
    expect(calls).toHaveLength(0);
  });

  it("refreshes without Web Locks", async () => {
    vi.stubGlobal("navigator", undefined);
    setSession(session("old", -10));
    const calls = mockFetch((request) => (pathOf(request) === "/api/auth/refresh" ? refreshTo("new") : json(200, {})));
    await Promise.all([authFetch(new Request(`${BASE}/api/me`)), authFetch(new Request(`${BASE}/api/me`))]);
    expect(calls.filter((call) => call.url.endsWith("/api/auth/refresh"))).toHaveLength(1);
    expect(getSession()?.user_id).toBe("u-new");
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
    jar = "old";
    const calls = mockFetch((request) => {
      if (pathOf(request) === "/api/auth/refresh") return refreshTo("new");
      return jar === "new" ? json(200, {}) : json(401, {});
    });
    await Promise.all([authFetch(new Request(`${BASE}/api/me`)), authFetch(new Request(`${BASE}/api/me`))]);
    expect(calls.filter((call) => call.url.endsWith("/api/auth/refresh"))).toHaveLength(1);
  });
});
