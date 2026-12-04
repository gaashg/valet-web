"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { ApiResult } from "@/lib/api/client";

export type LoadState<T> = { status: "loading" } | { status: "error"; code: string } | { status: "ready"; data: T };

/**
 * Load data for a screen. `load` must be stable (a module-level function or
 * useCallback). After reload(), the last data stays on screen until the new
 * answer arrives; set() replaces it locally, for an answer a mutation returned.
 */
export function useLoad<T>(load: () => Promise<ApiResult<T>>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadState<T>>({ status: "loading" });
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const set = useCallback((data: T) => setResult({ status: "ready", data }), []);

  useEffect(() => {
    let cancelled = false;
    load().then((answer) => {
      if (cancelled) return;
      if (answer.ok) setResult({ status: "ready", data: answer.data });
      else setResult((last) => (last.status === "ready" && attempt > 0 ? last : { status: "error", code: answer.code }));
    });
    return () => {
      cancelled = true;
    };
  }, [load, attempt]);

  return useMemo(() => ({ state: result, reload, set }), [result, reload, set]);
}
