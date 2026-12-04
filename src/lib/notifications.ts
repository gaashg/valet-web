// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

// The bell's count, and how the notification center shows times (design 12, screen 13).
// The count refreshes when the app comes back to the screen, every 2 minutes while
// it's visible, and when the service worker shows a push.

import { useEffect, useSyncExternalStore } from "react";

import { api, run } from "@/lib/api/client";
import { dayLabel } from "@/lib/bookings";
import { formatTime, localDate, MINUTE_MS, toDate } from "@/lib/time";
import { he } from "@/strings/he";

const REFRESH_MS = 120_000;

let unread = 0;
const listeners = new Set<() => void>();

export function setUnread(count: number): void {
  if (count === unread) return;
  unread = count;
  for (const listener of listeners) listener();
}

export async function refreshUnread(): Promise<void> {
  const answer = await run(api.GET("/api/notifications/unread"));
  if (answer.ok) setUnread(answer.data.unread);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The unread count for the bell. Mount once, in the app shell. */
export function useUnread(): number {
  const count = useSyncExternalStore(
    subscribe,
    () => unread,
    () => 0,
  );

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void refreshUnread();
    };
    refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    // sw.js posts {type: "push"} to open windows when a notification arrives.
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "push") void refreshUnread();
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, []);

  return count;
}

/** "לפני 5 דק׳" within the hour, "14:30" earlier today, then "אתמול, 14:30". */
export function whenLabel(created: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - toDate(created).getTime()) / MINUTE_MS));
  if (minutes < 60) return he.notifications.minutesAgo(minutes);
  const today = localDate(now);
  const day = localDate(created);
  const time = formatTime(created);
  return day === today ? time : `${dayLabel(day, today)}, ${time}`;
}

/** Split into today and earlier, keeping the server's order (newest first). */
export function splitByDay<T extends { created_at: string }>(items: T[], now: Date): { today: T[]; earlier: T[] } {
  const today = localDate(now);
  return {
    today: items.filter((item) => localDate(item.created_at) === today),
    earlier: items.filter((item) => localDate(item.created_at) !== today),
  };
}
