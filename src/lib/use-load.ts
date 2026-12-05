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

import type { ApiResult } from "@/lib/api/client";
import { markStale } from "@/lib/stale";

export type LoadState<T> = { status: "loading" } | { status: "error"; code: string } | { status: "ready"; data: T };

/**
 * When a screen reads its data again by itself (CR-7):
 * - "focus": when the app comes back to the screen, and when the connection returns;
 * - a number: also every so many milliseconds while the screen is visible;
 * - "off": never, for forms and sheets, so a reload doesn't replace what is being edited.
 */
export type Refresh = "focus" | "off" | number;

/** Home and its request card, while the app is on screen: about a request a minute (open issue 17). */
export const HOME_REFRESH_MS = 60_000;

type Loaded<T> = { state: LoadState<T>; stale: boolean; from: unknown };

/** A failure that may pass: no network, too many requests, the server down. */
function passing(status: number): boolean {
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

/**
 * Load data for a screen. `load` must be stable (a module-level function or
 * useCallback); its signal aborts when the answer is no longer wanted (CR-21).
 *
 * After reload(), the last data stays on screen until the new answer arrives. If
 * that reload fails for a reason that may pass, the data stays, `stale` is true and
 * the banner under the header offers to try again. A definite answer (gone, not
 * allowed, a period in the past) replaces it. set() replaces the data locally, for
 * an answer a mutation returned.
 */
export function useLoad<T>(
  load: (signal: AbortSignal) => Promise<ApiResult<T>>,
  { refresh = "focus" }: { refresh?: Refresh } = {},
) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded<T>>({ state: { status: "loading" }, stale: false, from: null });
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const set = useCallback(
    (data: T) => setLoaded(({ from }) => ({ state: { status: "ready", data }, stale: false, from })),
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then((answer) => {
      if (controller.signal.aborted) return;
      setLoaded((last) => {
        if (answer.ok) return { state: { status: "ready", data: answer.data }, stale: false, from: load };
        // The same data read again: keep it on screen, marked as maybe old.
        if (last.state.status === "ready" && last.from === load && passing(answer.status)) {
          return last.stale ? last : { ...last, stale: true };
        }
        return { state: { status: "error", code: answer.code }, stale: false, from: load };
      });
    });
    return () => controller.abort();
  }, [load, attempt]);

  const { state, stale } = loaded;
  useEffect(() => (stale ? markStale(reload) : undefined), [stale, reload]);

  useEffect(() => {
    if (refresh === "off") return;
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", reload);
    const timer = typeof refresh === "number" ? window.setInterval(onVisible, refresh) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", reload);
      window.clearInterval(timer);
    };
  }, [refresh, reload]);

  return useMemo(() => ({ state, stale, reload, set }), [state, stale, reload, set]);
}
