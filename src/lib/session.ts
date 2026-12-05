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

// The API accepts only "Authorization: Bearer" (design 6.4), so the session
// lives in the browser. Kept in localStorage so the installed app stays
// logged in. Never logged, never sent anywhere but our own /api.
export type Session = components["schemas"]["SessionOut"];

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

export function parseSession(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Session>;
    if (typeof value.access_token !== "string" || typeof value.refresh_token !== "string") return null;
    if (typeof value.expires_at !== "number") return null;
    return {
      access_token: value.access_token,
      refresh_token: value.refresh_token,
      expires_at: value.expires_at,
      aal: value.aal === "aal2" ? "aal2" : "aal1",
      mfa_factor_id: typeof value.mfa_factor_id === "string" ? value.mfa_factor_id : null,
    };
  } catch {
    return null;
  }
}

export function setSession(session: Session): void {
  storage()?.setItem(KEY, JSON.stringify(session));
  notify();
}

export function clearSession(): void {
  storage()?.removeItem(KEY);
  notify();
}

/** The user id inside the access token (the JWT "sub"). Not verified: for keying only. */
export function subjectOf(session: Session): string {
  try {
    const payload = session.access_token.split(".")[1] ?? "";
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
