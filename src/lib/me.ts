"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { api, run, type Schemas } from "@/lib/api/client";
import { disablePush } from "@/lib/push";
import { clearSession, subjectOf, useSession } from "@/lib/session";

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
      if (answer.ok) setResult({ key, state: { status: "ready", me: answer.data } });
      else if (answer.status === 401) clearSession(); // phase becomes "out"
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
}
