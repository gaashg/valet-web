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
