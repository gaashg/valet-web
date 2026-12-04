// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { timesLabel } from "@/lib/bookings";
import { clipPeriod, dayBounds, type LocalDate } from "@/lib/time";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Period = { start: string | Date; end: string | Date };

/**
 * One local day as a bar from 00:00 (at the start, the right in RTL) to
 * 24:00: free time in green, booked time in yellow on top, and an optional
 * new window outlined in blue (design 12.5.4 item 3, screen 9).
 */
export function DayTimeline({
  date,
  free,
  booked,
  highlight = null,
  label,
  scale = true,
  className,
}: {
  date: LocalDate;
  free: Period[];
  booked: Period[];
  highlight?: Period | null;
  label: string;
  /** The hour marks under the bar. A stack of days shows them once, with HourScale. */
  scale?: boolean;
  className?: string;
}) {
  const day = dayBounds(date);
  const length = day.end.getTime() - day.start.getTime();
  const place = (periods: Period[]) =>
    periods
      .map((p) => clipPeriod(toDate(p.start), toDate(p.end), day.start, day.end))
      .filter((p): p is { start: Date; end: Date } => p !== null)
      .map((p) => ({
        ...p,
        from: ((p.start.getTime() - day.start.getTime()) / length) * 100,
        width: ((p.end.getTime() - p.start.getTime()) / length) * 100,
      }));
  const freeParts = place(free);
  const bookedParts = place(booked);
  const newPart = highlight ? place([highlight]) : [];
  const summary = [
    freeParts.length ? `${he.mySpot.legendFree} ${timesLabel(freeParts)}` : null,
    bookedParts.length ? `${he.mySpot.legendBooked} ${timesLabel(bookedParts)}` : null,
    newPart.length ? `${he.publish.newWindow} ${timesLabel(newPart)}` : null,
  ]
    .filter(Boolean)
    .join("; ");

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div
        role="img"
        aria-label={summary ? `${label}: ${summary}` : label}
        className="relative h-7 overflow-hidden rounded-full border-2 border-ink bg-surface"
      >
        {[25, 50, 75].map((at) => (
          <span key={at} aria-hidden className="absolute inset-y-0 w-px bg-road" style={{ insetInlineStart: `${at}%` }} />
        ))}
        {freeParts.map((p, i) => (
          <span
            key={`f${i}`}
            className="absolute inset-y-0 bg-free"
            style={{ insetInlineStart: `${p.from}%`, width: `${p.width}%` }}
          />
        ))}
        {bookedParts.map((p, i) => (
          <span
            key={`b${i}`}
            className="absolute inset-y-0 border-x-2 border-ink bg-primary"
            style={{ insetInlineStart: `${p.from}%`, width: `${p.width}%` }}
          />
        ))}
        {newPart.map((p, i) => (
          <span
            key={`n${i}`}
            className="absolute inset-y-0.5 rounded-full border-[3px] border-secondary"
            style={{ insetInlineStart: `${p.from}%`, width: `${p.width}%` }}
          />
        ))}
      </div>
      {scale && <HourScale />}
    </div>
  );
}

/** 00, 06, 12, 18, 24 under a day bar. */
export function HourScale({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex justify-between text-[11px] text-muted-foreground", className)}>
      <span>00</span>
      <span>06</span>
      <span>12</span>
      <span>18</span>
      <span>24</span>
    </div>
  );
}

function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}
