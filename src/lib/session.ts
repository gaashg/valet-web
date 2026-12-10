// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { useSyncExternalStore } from "react";

import type { components } from "@/lib/api/schema";

// The tokens live in httpOnly cookies that only our /api reads (design 6.2, open
// issue 28): script never sees them. What's kept here is what the app needs to know
// about the session: whose it is, when its access token expires (to refresh early),
// and whether it still needs the second factor. In localStorage, so the installed
// app stays logged in and every tab sees a login or logout.
export type Session = Pick<components["schemas"]["SessionOut"], "user_id" | "expires_at" | "aal" | "mfa_factor_id">;

const KEY = "valet.session";
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedSession: Session | null = null;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // Storage can be blocked (private mode, settings).
  }
}

export function getSession(): Session | null {
  const raw = storage()?.getItem(KEY) ?? null;
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSession = parseSession(raw);
  }
  return cachedSession;
}

type Stored = Partial<Session> & { access_token?: unknown; refresh_token?: unknown };

function readStored(raw: string | null): Stored | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" ? (value as Stored) : null;
  } catch {
    return null;
  }
}

export function parseSession(raw: string | null): Session | null {
  const value = readStored(raw);
  if (!value || typeof value.expires_at !== "number") return null;
  // A session kept before the cookies has its tokens here, and no user_id.
  const user = typeof value.user_id === "string" ? value.user_id : subjectOf(value.access_token);
  if (!user) return null;
  return {
    user_id: user,
    expires_at: value.expires_at,
    aal: value.aal === "aal2" ? "aal2" : "aal1",
    mfa_factor_id: typeof value.mfa_factor_id === "string" ? value.mfa_factor_id : null,
  };
}

/**
 * The refresh token of a session kept before the cookies, if this phone has one.
 * The first refresh sends it once, the server moves the session into cookies, and
 * setSession then overwrites it with a value that has no tokens.
 */
export function legacyRefreshToken(): string | null {
  const token = readStored(storage()?.getItem(KEY) ?? null)?.refresh_token;
  return typeof token === "string" && token ? token : null;
}

/** Keep a session's hint. An answer that has tokens in it is stored without them. */
export function setSession(session: Session): void {
  const { user_id, expires_at, aal, mfa_factor_id } = session;
  storage()?.setItem(KEY, JSON.stringify({ user_id, expires_at, aal, mfa_factor_id }));
  notify();
}

export function clearSession(): void {
  storage()?.removeItem(KEY);
  notify();
}

/** The user id inside an access token (the JWT "sub"). Not verified: for keying only. */
export function subjectOf(token: unknown): string {
  if (typeof token !== "string") return "";
  try {
    const payload = token.split(".")[1] ?? "";
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === "string" ? sub : "";
  } catch {
    return "";
  }
}

/**
 * A password or email-link session of someone who has a second factor: it still
 * needs the code (design 6.2, CR-5). Login keeps such a session in memory only;
 * one stored by an email link is held at the code step by the app shell.
 */
export function needsSecondFactor(session: Session | null | undefined): boolean {
  return !!session && session.aal === "aal1" && !!session.mfa_factor_id;
}

/** Seconds left before the access token expires. Negative once it has. */
export function secondsLeft(session: Session, nowMs: number = Date.now()): number {
  return session.expires_at - Math.floor(nowMs / 1000);
}

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab logged in or out.
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The current session, or null. Undefined during server render and hydration. */
export function useSession(): Session | null | undefined {
  return useSyncExternalStore(subscribe, getSession, () => undefined);
}
