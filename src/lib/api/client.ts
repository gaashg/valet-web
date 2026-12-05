// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import createClient from "openapi-fetch";

import { forgetThisPerson } from "@/lib/forget";
import { isAccessChange, reloadMe } from "@/lib/me-reload";
import { clearSession, getSession, secondsLeft, setSession, type Session } from "@/lib/session";

import type { components, paths } from "./schema";

export type Schemas = components["schemas"];

// Routes that work without a session. They never get the header, and a 401
// from them is an answer, not a reason to refresh.
const PUBLIC_PATHS = new Set([
  "/api/health",
  "/api/auth/signup",
  "/api/auth/resend",
  "/api/auth/magic-link",
  "/api/auth/recover",
  "/api/auth/login",
  "/api/auth/refresh",
  "/api/auth/verify",
  "/api/invites/check",
  // The guest page: no account, even when the phone has a resident's session.
  "/api/pass/view",
  "/api/pass/claim",
  "/api/pass/vacate",
]);

const REFRESH_EARLY_SECONDS = 60;
const REFRESH_LOCK = "valet-refresh";

/**
 * What a refresh ended in. Only "invalid" ends the session: the server rejected
 * the refresh token. "failed" is passing (offline, rate-limited, the server is
 * waking up), so the session is kept for the next try (CR-3).
 */
export type RefreshOutcome = { kind: "session"; session: Session } | { kind: "invalid" } | { kind: "failed" };

const INVALID: RefreshOutcome = { kind: "invalid" };
const FAILED: RefreshOutcome = { kind: "failed" };

let refreshing: Promise<RefreshOutcome> | null = null;

/**
 * Run fn holding a lock that every tab of this app shares (and, on Android, the
 * installed app with the browser), so two of them never spend the same refresh
 * token. Without Web Locks, fn just runs.
 */
async function withRefreshLock(fn: () => Promise<RefreshOutcome>): Promise<RefreshOutcome> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  return locks ? await locks.request(REFRESH_LOCK, fn) : fn();
}

async function refreshOnce(baseUrl: string, started: Session): Promise<RefreshOutcome> {
  // Another tab may have refreshed, or logged out, while this one waited for the lock.
  const current = getSession();
  if (!current) return INVALID;
  if (current.refresh_token !== started.refresh_token) return { kind: "session", session: current };
  try {
    const response = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: current.refresh_token }),
    });
    if (response.ok) {
      const next = (await response.json()) as Session;
      setSession(next);
      return { kind: "session", session: next };
    }
    if (response.status !== 401) return FAILED;
    // Don't clear a session someone logged in to meanwhile.
    if (getSession()?.refresh_token === current.refresh_token) {
      clearSession();
      forgetThisPerson({ keepInvite: true });
    }
    return INVALID;
  } catch {
    return FAILED; // Offline: keep the session and try again later.
  }
}

/**
 * Trade the refresh token for a new session. Concurrent callers in this tab share
 * one request, and other tabs wait for it (Web Locks). Only the server's 401
 * clears the session.
 */
export function refreshSession(baseUrl = ""): Promise<RefreshOutcome> {
  const started = getSession();
  if (!started) return Promise.resolve(INVALID);
  refreshing ??= withRefreshLock(() => refreshOnce(baseUrl, started))
    .catch(() => FAILED)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

function withToken(request: Request, session: Session): Request {
  const next = new Request(request);
  next.headers.set("Authorization", `Bearer ${session.access_token}`);
  return next;
}

/** An answer made here, shaped like the server's errors. */
function localError(status: number, code: string): Response {
  return new Response(JSON.stringify({ code }), { status, headers: { "Content-Type": "application/json" } });
}

/** The browser knows it has no network (navigator.onLine is false). */
export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/**
 * fetch for the API client: adds the token, refreshes early, and retries once
 * after a 401. When a refresh fails for a passing reason, a dead token is never
 * sent: the answer is a local 503, so nothing reads it as "logged out".
 * Offline, it fails at once, as fetch does, so run() answers NETWORK without
 * waiting for a request that can't leave (CR-29).
 */
export function createAuthFetch(baseUrl = "") {
  return async function authFetch(request: Request): Promise<Response> {
    if (isOffline()) throw new TypeError("Offline");
    if (PUBLIC_PATHS.has(new URL(request.url).pathname)) return fetch(request);
    // A caller's own token (the login's two-factor step, before anything is stored).
    if (request.headers.has("Authorization")) return fetch(request);
    let session = getSession();
    if (!session) return fetch(request);
    const retry = request.clone();
    if (secondsLeft(session) < REFRESH_EARLY_SECONDS) {
      const outcome = await refreshSession(baseUrl);
      if (outcome.kind === "session") session = outcome.session;
      else if (outcome.kind === "invalid") return localError(401, "UNAUTHENTICATED");
      else if (secondsLeft(session) <= 0) return localError(503, "UNAVAILABLE");
    }
    const response = await fetch(withToken(request, session));
    if (response.status !== 401) return noticeAccessChange(response);
    const outcome = await refreshSession(baseUrl);
    if (outcome.kind === "session") return noticeAccessChange(await fetch(withToken(retry, outcome.session)));
    return outcome.kind === "invalid" ? response : localError(503, "UNAVAILABLE");
  };
}

/**
 * A 403 that means the person's access changed (suspended, left, no longer an
 * admin): the screens read /api/me again and route by it, instead of showing an
 * error on every screen (CR-8).
 */
async function noticeAccessChange(response: Response): Promise<Response> {
  if (response.status !== 403) return response;
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => null);
  if (body && typeof body === "object" && "code" in body && isAccessChange(body.code)) reloadMe();
  return response;
}

export function createApi(baseUrl = "") {
  return createClient<paths>({ baseUrl, fetch: createAuthFetch(baseUrl) });
}

export const api = createApi();

// ---- Results and errors ----

export type ApiFailure = { ok: false; status: number; code: string };
export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

/** Error codes the client adds to the server's own codes. */
export const NETWORK_ERROR = "NETWORK";
export const UNKNOWN_ERROR = "UNKNOWN";

export function errorCode(status: number, body: unknown): string {
  if (body && typeof body === "object" && "code" in body && typeof body.code === "string") return body.code;
  if (status === 503 || status === 502 || status === 504) return "UNAVAILABLE";
  if (status === 401) return "UNAUTHENTICATED";
  return UNKNOWN_ERROR;
}

/** Wrap an openapi-fetch call: never throws, and always gives a code on failure. */
export async function run<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<ApiResult<T>> {
  try {
    const { data, error, response } = await call;
    if (response.ok) return { ok: true, data: data as T };
    return { ok: false, status: response.status, code: errorCode(response.status, error) };
  } catch {
    return { ok: false, status: 0, code: NETWORK_ERROR };
  }
}
