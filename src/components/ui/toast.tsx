// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

// A small toast (design 12.4: a toast with "לבטל"). Written here instead of
// shadcn's Sonner, which would add two packages. One toast at a time; a new
// one replaces the old. Screen readers hear it through a polite live region.

export type ToastOptions = {
  action?: { label: string; onClick: () => void };
  tone?: "default" | "error";
  durationMs?: number;
};

type ToastState = ToastOptions & { id: number; message: string };

let current: ToastState | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function toast(message: string, options: ToastOptions = {}) {
  current = { ...options, id: nextId++, message };
  emit();
}

export function dismissToast() {
  current = null;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function Toaster() {
  const state = React.useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );

  React.useEffect(() => {
    if (!state) return;
    const timer = setTimeout(dismissToast, state.durationMs ?? (state.action ? 6000 : 4000));
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4"
    >
      {state && (
        <div
          key={state.id}
          className={cn(
            "pointer-events-auto flex w-full max-w-md animate-in items-center justify-between gap-3 rounded-small border-ink px-4 py-2 shadow-hard-md fade-in-0 slide-in-from-bottom-4",
            state.tone === "error" ? "bg-urgent text-urgent-foreground" : "bg-ink text-surface",
          )}
        >
          <span className="py-2 text-[15px]">{state.message}</span>
          {state.action && (
            <button
              type="button"
              className="min-h-12 shrink-0 px-2 font-bold underline underline-offset-4"
              onClick={() => {
                state.action?.onClick();
                dismissToast();
              }}
            >
              {state.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
