// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { api, type ApiResult, run, type Schemas } from "@/lib/api/client";
import { forgetThisPerson } from "@/lib/forget";
import { meEpoch, reloadMe, subscribeMeReload } from "@/lib/me-reload";
import { disablePush, unsubscribeHere } from "@/lib/push";
import { clearSession, useSession } from "@/lib/session";
import { parseTheme } from "@/lib/theme";
import { applyTheme } from "@/lib/use-theme";

export type MeState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "error"; code: string }
  | { status: "ready"; me: Schemas["MeOut"] };

const LOADING: MeState = { status: "loading" };
const ANONYMOUS: MeState = { status: "anonymous" };

type Result = { key: string; state: MeState };

/**
 * Loads /api/me for the current session. The result is stable between
 * renders, so effects may depend on it. While a reload runs, the last
 * answer stays on screen.
 *
 * It reloads when reloadMe() is called (an answer that says the person's access
 * changed) and when the app comes back to the screen, so a suspension or a new
 * role shows without restarting the app (CR-8).
 */
export function useMe(): MeState & { reload: () => void } {
  const session = useSession();
  const epoch = useSyncExternalStore(subscribeMeReload, meEpoch, () => 0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  // Refetch when someone logs in or out, not on every token refresh.
  const phase = session === undefined ? "hydrating" : session ? "in" : "out";
  const user = session?.user_id ?? "";
  const mine = `in:${user}:`;
  const key = `${phase}:${user}:${attempt}:${epoch}`;

  useEffect(() => {
    if (phase !== "in") return;
    let cancelled = false;
    run(api.GET("/api/me")).then((answer) => {
      if (cancelled) return;
      // The profile's theme wins over this phone's cookie: it was chosen on some phone.
      if (answer.ok) applyTheme(parseTheme(answer.data.theme));
      setResult((previous) => {
        const last = previous && previous.state.status === "ready" && previous.key.startsWith(mine) ? previous : null;
        if (answer.ok) {
          // Unchanged: the same object, so nothing that depends on it runs again.
          const same = last?.state.status === "ready" && JSON.stringify(last.state.me) === JSON.stringify(answer.data);
          return same ? last : { key, state: { status: "ready", me: answer.data } };
        }
        // A rejected refresh token already cleared the session (phase becomes "out").
        // A reload that failed for now keeps the last answer on screen. A first load
        // that failed, a 401 included, is shown as an error: never a logout (CR-3).
        return last ?? { key, state: { status: "error", code: answer.code } };
      });
    });
    return () => {
      cancelled = true;
    };
  }, [phase, key, mine]);

  // Back on the screen: a role or a status may have changed meanwhile.
  useEffect(() => {
    if (phase !== "in") return;
    const onVisible = () => {
      if (document.visibilityState === "visible") reloadMe();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [phase]);

  const state: MeState =
    phase === "hydrating"
      ? LOADING
      : phase === "out"
        ? ANONYMOUS
        : result && (result.key === key || (result.state.status === "ready" && result.key.startsWith(mine)))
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

/**
 * Change the account's email with a code from each address (open issue 30). The
 * server ends every session of the account and drops its push subscriptions, so,
 * like logging out everywhere, this phone forgets the session once the server
 * confirms. `action` is the call: an admin's may run twice, after a fresh code.
 */
export async function changeEmail(action: () => Promise<ApiResult<unknown>>): Promise<ApiResult<unknown>> {
  const answer = await action();
  if (answer.ok) {
    await unsubscribeHere().catch(() => null);
    clearSession();
    forgetThisPerson();
  }
  return answer;
}
