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

import { countdown, type Countdown } from "@/lib/countdown";
import { cn } from "@/lib/utils";

// A small toast (design 12.4: a toast with "לבטל"). Written here instead of
// shadcn's Sonner, which would add two packages. One toast at a time; a new
// one replaces the old. Screen readers hear news politely and errors at once,
// through two live regions that are always there (CR-22).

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

/**
 * How long a toast stays: longer for errors, longest with a button. The clock
 * stops while the toast is pointed at or focused, and while the app is hidden (CR-22).
 */
export function toastMs(options: ToastOptions): number {
  return options.durationMs ?? (options.action ? 10_000 : options.tone === "error" ? 8000 : 4000);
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

  const clock = React.useRef<Countdown | null>(null);

  React.useEffect(() => {
    if (!state) return;
    const timer = countdown(toastMs(state), dismissToast);
    const onVisibility = () =>
      document.visibilityState === "hidden" ? timer.hold("hidden") : timer.release("hidden");
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    clock.current = timer;
    return () => {
      timer.cancel();
      document.removeEventListener("visibilitychange", onVisibility);
      if (clock.current === timer) clock.current = null;
    };
  }, [state]);

  const error = state?.tone === "error";
  const card = state && (
    <div
      key={state.id}
      onPointerEnter={() => clock.current?.hold("pointer")}
      onPointerLeave={() => clock.current?.release("pointer")}
      onFocus={() => clock.current?.hold("focus")}
      onBlur={() => clock.current?.release("focus")}
      className={cn(
        "pointer-events-auto flex w-full animate-in items-center justify-between gap-3 rounded-small border-ink px-4 py-2 shadow-hard-md fade-in-0 slide-in-from-bottom-4",
        error ? "bg-urgent text-urgent-foreground" : "bg-ink text-surface",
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
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center px-4">
      <div role="status" aria-live="polite" className="w-full max-w-md">
        {!error && card}
      </div>
      <div role="alert" aria-live="assertive" className="w-full max-w-md">
        {error && card}
      </div>
    </div>
  );
}
