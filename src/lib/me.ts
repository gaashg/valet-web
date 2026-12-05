// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { api, type ApiResult, run, type Schemas } from "@/lib/api/client";
import { forgetThisPerson } from "@/lib/forget";
import { disablePush, unsubscribeHere } from "@/lib/push";
import { clearSession, subjectOf, useSession } from "@/lib/session";
import { parseTheme } from "@/lib/theme";
import { applyTheme } from "@/lib/use-theme";

export type MeState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "error"; code: string }
  | { status: "ready"; me: Schemas["MeOut"] };

const LOADING: MeState = { status: "loading" };
const ANONYMOUS: MeState = { status: "anonymous" };

/**
 * Loads /api/me for the current session. The result is stable between
 * renders, so effects may depend on it. While a reload runs, the last
 * answer stays on screen.
 */
export function useMe(): MeState & { reload: () => void } {
  const session = useSession();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; state: MeState } | null>(null);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  // Refetch when someone logs in or out, not on every token refresh.
  const phase = session === undefined ? "hydrating" : session ? "in" : "out";
  const user = session ? subjectOf(session) : "";
  const key = `${phase}:${user}:${attempt}`;

  useEffect(() => {
    if (phase !== "in") return;
    let cancelled = false;
    run(api.GET("/api/me")).then((answer) => {
      if (cancelled) return;
      if (answer.ok) {
        // The profile's theme wins over this phone's cookie: it was chosen on some phone.
        applyTheme(parseTheme(answer.data.theme));
        setResult({ key, state: { status: "ready", me: answer.data } });
      }
      // A rejected refresh token already cleared the session (phase becomes "out").
      // Anything else, a 401 included, is shown as an error: never a logout (CR-3).
      else setResult({ key, state: { status: "error", code: answer.code } });
    });
    return () => {
      cancelled = true;
    };
  }, [phase, key]);

  const state: MeState =
    phase === "hydrating"
      ? LOADING
      : phase === "out"
        ? ANONYMOUS
        : result && (result.key === key || (result.state.status === "ready" && result.key.startsWith(`in:${user}:`)))
          ? result.state
          : LOADING;

  return useMemo(() => ({ ...state, reload }), [state, reload]);
}

/**
 * Log out on the server (best effort) and forget the session here. This phone's
 * push subscription goes first, so the next person to log in on it doesn't get
 * this person's notifications.
 */
export async function logout(): Promise<void> {
  await disablePush().catch(() => null);
  await run(api.POST("/api/auth/logout", { body: { scope: "local" } }));
  clearSession();
  forgetThisPerson();
}

/**
 * Log out of every device (design 7.4.2, CR-9): for a lost phone, or one borrowed to
 * log in. The server ends every session and drops every push subscription of the
 * account; the other phones are logged out at their next request. Only a logout the
 * server confirms ends the session here: a failed one must not look done.
 */
export async function logoutEverywhere(): Promise<ApiResult<unknown>> {
  const answer = await run(api.POST("/api/auth/logout", { body: { scope: "global" } }));
  if (answer.ok) {
    await unsubscribeHere().catch(() => null);
    clearSession();
    forgetThisPerson();
  }
  return answer;
}

/**
 * Delete the account (design 6.6). The server ends the person's bookings, links and
 * requests and deletes everything about them; this phone then forgets the session
 * and its push subscription.
 */
export async function deleteAccount(): Promise<ApiResult<unknown>> {
  const answer = await run(api.DELETE("/api/me"));
  if (answer.ok) {
    await unsubscribeHere().catch(() => null);
    clearSession();
    forgetThisPerson();
  }
  return answer;
}
