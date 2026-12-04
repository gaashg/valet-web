// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import createClient from "openapi-fetch";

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

let refreshing: Promise<Session | null> | null = null;

/**
 * Trade the refresh token for a new session. Concurrent callers share one
 * request. A 401 means the session is over, so it is cleared.
 */
export function refreshSession(baseUrl = ""): Promise<Session | null> {
  const session = getSession();
  if (!session) return Promise.resolve(null);
  refreshing ??= (async () => {
    try {
      const response = await fetch(`${baseUrl}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      });
      if (response.ok) {
        const next = (await response.json()) as Session;
        setSession(next);
        return next;
      }
      if (response.status === 401) clearSession();
      return null;
    } catch {
      return null; // Offline: keep the session and try again later.
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

function withToken(request: Request, session: Session): Request {
  const next = new Request(request);
  next.headers.set("Authorization", `Bearer ${session.access_token}`);
  return next;
}

/** fetch for the API client: adds the token, refreshes early, and retries once after a 401. */
export function createAuthFetch(baseUrl = "") {
  return async function authFetch(request: Request): Promise<Response> {
    if (PUBLIC_PATHS.has(new URL(request.url).pathname)) return fetch(request);
    let session = getSession();
    if (!session) return fetch(request);
    const retry = request.clone();
    if (secondsLeft(session) < REFRESH_EARLY_SECONDS) {
      session = (await refreshSession(baseUrl)) ?? getSession();
      if (!session) return fetch(request);
    }
    const response = await fetch(withToken(request, session));
    if (response.status !== 401) return response;
    const fresh = await refreshSession(baseUrl);
    return fresh ? fetch(withToken(retry, fresh)) : response;
  };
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
