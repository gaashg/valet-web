// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { BellIcon, ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { EmptyState } from "@/components/empty-state";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { api, run, type Schemas } from "@/lib/api/client";
import { setUnread, splitByDay, whenLabel } from "@/lib/notifications";
import { appPath } from "@/lib/paths";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Item = Schemas["NotificationOut"];
type Settings = Schemas["NotificationSettingsOut"];

async function loadCenter() {
  const [center, settings] = await Promise.all([
    run(api.GET("/api/notifications")),
    run(api.GET("/api/profile/notifications")),
  ]);
  if (!center.ok) return center;
  return { ok: true as const, data: { ...center.data, settings: settings.ok ? settings.data : null } };
}

function hasChannel(settings: Settings | null): boolean {
  return !settings || settings.push_devices > 0 || settings.telegram_connected;
}

// Screen 13: the last 14 days, today first. Opening it marks everything as read,
// but this visit still shows which ones were new.
export default function NotificationsPage() {
  const now = useNow();
  const { state, reload } = useLoad(loadCenter);
  const unread = state.status === "ready" ? state.data.unread : 0;

  useEffect(() => {
    if (unread === 0) return;
    run(api.POST("/api/notifications/read", { body: {} })).then((answer) => {
      if (answer.ok) setUnread(answer.data.unread);
    });
  }, [unread]);

  if (state.status === "loading") return <ScreenSkeleton />;
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;

  const { items, settings } = state.data;
  const { today, earlier } = splitByDay(items, now);

  return (
    <>
      <h1 className="text-[24px] leading-tight font-bold">{he.notifications.title}</h1>

      {!hasChannel(settings) && (
        <Notice>
          <p>{he.notifications.noChannel}</p>
          <Link href="/settings" className="mt-1 inline-flex min-h-12 items-center font-bold">
            {he.notifications.toSettings}
          </Link>
        </Notice>
      )}

      {items.length === 0 && <EmptyState Icon={BellIcon} body={he.notifications.empty} />}

      {[
        { label: he.notifications.today, list: today },
        { label: he.notifications.earlier, list: earlier },
      ].map(
        ({ label, list }) =>
          list.length > 0 && (
            <section key={label} aria-label={label} className="flex flex-col gap-2.5">
              <h2 className="text-[17px] font-bold">{label}</h2>
              <ul className="flex flex-col gap-2.5">
                {list.map((item) => (
                  <li key={item.id}>
                    <NotificationRow item={item} now={now} />
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </>
  );
}

function NotificationRow({ item, now }: { item: Item; now: Date }) {
  return (
    <Link
      href={appPath(item.url)}
      className={cn(
        "flex min-h-12 items-center gap-3 rounded-card border-ink p-3.5 text-foreground no-underline shadow-hard-sm active:translate-y-[3px] active:shadow-none",
        item.read ? "bg-surface" : "bg-chip",
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="flex items-center gap-2 text-[16px] font-bold">
          {!item.read && (
            <span className="size-2.5 shrink-0 rounded-full border-2 border-ink bg-urgent" aria-hidden />
          )}
          {!item.read && <span className="sr-only">{he.notifications.unread}: </span>}
          {item.title}
        </p>
        {item.body && <p className="text-[14px] text-muted-foreground">{item.body}</p>}
        <p className="text-[13px] text-muted-foreground">{whenLabel(item.created_at, now)}</p>
      </div>
      <ChevronLeftIcon className="size-5 shrink-0" strokeWidth={2.4} aria-hidden />
    </Link>
  );
}
