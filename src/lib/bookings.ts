// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Schemas } from "@/lib/api/client";
import { type Limits, windowMinutes } from "@/lib/limits";
import {
  addDays,
  addMinutes,
  floorSlot,
  formatTime,
  localDate,
  minutesUntil,
  toDate,
  zonedParts,
  type LocalDate,
} from "@/lib/time";
import { he } from "@/strings/he";

type Status = Schemas["BookingStatus"];

/** How long a spot must be free to count in home's "פנויות עכשיו". */
export const NOW_WINDOW_MINUTES = 60;
/** The period search and a new request open with (design 11.1.2: "now, for 3 hours"). */
export const SEARCH_WINDOW_MINUTES = 180;

/**
 * Home's search: from the current 10-minute slot, as long as one booking may be (and
 * no further ahead than the building allows), so "להזמין" on a free spot can book it
 * until its free time ends (design 12.5.1, docs/mockups/home-toy-v3.html).
 */
export function homeWindow(now: Date, limits: Limits): { start: Date; end: Date } {
  const start = floorSlot(now);
  const longest = Math.min(windowMinutes(limits.max_booking_minutes, limits), limits.max_days_ahead * 24 * 60);
  return { start, end: addMinutes(start, longest) };
}

export type FreeSpot = { spot_id: string; number: string; place: string; until: string };

/**
 * "פנויות עכשיו" (CR-2): the spots free from the search's start for at least the
 * next hour, or the building's longest booking if that is shorter. Longest free
 * first; `until` is when that free time ends, within the search.
 */
export function freeNow(search: Pick<Schemas["SearchOut"], "start" | "spots">, limits: Limits): FreeSpot[] {
  const start = toDate(search.start).getTime();
  const needed = addMinutes(start, windowMinutes(NOW_WINDOW_MINUTES, limits)).getTime();
  const free = search.spots.flatMap((spot) => {
    const first = spot.free[0];
    if (!first || toDate(first.start).getTime() > start || toDate(first.end).getTime() < needed) return [];
    return [{ spot_id: spot.spot_id, number: spot.number, place: placeOf(spot), until: first.end }];
  });
  return free.sort((a, b) => toDate(b.until).getTime() - toDate(a.until).getTime());
}

/** When free time ends: "19:00", or "מחר, 07:00" on another day (midnight stays "00:00"). */
export function untilLabel(end: string | Date, now: Date): string {
  const today = localDate(now);
  const e = zonedParts(end);
  if (e.date === today || (e.date === addDays(today, 1) && e.time === "00:00")) return e.time;
  return he.time.at(dayLabel(e.date, today), e.time);
}
type Timed = { start: string; end: string; status: Status };

/** Upcoming, running or overstaying: the booking holds its spot. */
export function isOpen(status: Status): boolean {
  return status === "confirmed" || status === "active" || status === "overstay";
}

export type Phase = "running" | "upcoming" | "past";

/**
 * Where a booking stands for the screens. A confirmed booking whose start has
 * passed is running: the tick marks it active within 5 minutes.
 */
export function phaseOf(booking: Timed, now: Date): Phase {
  if (!isOpen(booking.status)) return "past";
  return toDate(booking.start) <= now ? "running" : "upcoming";
}

/** Bookings split for the history screen: running and upcoming soonest first, past newest first. */
export function groupByPhase<T extends Timed>(bookings: T[], now: Date): Record<Phase, T[]> {
  const groups: Record<Phase, T[]> = { running: [], upcoming: [], past: [] };
  for (const booking of bookings) groups[phaseOf(booking, now)].push(booking);
  const byStart = (a: T, b: T) => toDate(a.start).getTime() - toDate(b.start).getTime();
  groups.running.sort((a, b) => toDate(a.end).getTime() - toDate(b.end).getTime());
  groups.upcoming.sort(byStart);
  groups.past.sort((a, b) => byStart(b, a));
  return groups;
}

/** The booking for the home card: the running one that ends first. */
export function currentBooking<T extends Timed>(bookings: T[], now: Date): T | null {
  return groupByPhase(bookings, now).running[0] ?? null;
}

/** "קומה -1, כניסה B", or an empty string. */
export function placeOf(spot: { floor?: string | null; entrance?: string | null }): string {
  const parts: string[] = [];
  if (spot.floor) parts.push(he.place.floor(spot.floor));
  if (spot.entrance) parts.push(he.place.entrance(spot.entrance));
  return parts.join(", ");
}

export type ActiveView = {
  number: string;
  /** "קומה -1, כניסה B", or an empty string. */
  place: string;
  /** "HH:MM", when the booking ends. */
  until: string;
  /** The booking's time is up and the spot isn't free yet. */
  overstay: boolean;
  /** Whole minutes left; 0 once it's overstay. */
  left: number;
  /** "עוד שעה", or "הזמן נגמר". */
  leftLabel: string;
};

/** What home's running-booking card shows, whatever the theme draws (CR-34). */
export function activeView(
  booking: { number: string; end: string; status: Status; floor?: string | null; entrance?: string | null },
  now: Date,
): ActiveView {
  const overstay = booking.status === "overstay" || toDate(booking.end) <= now;
  const left = overstay ? 0 : minutesUntil(booking.end, now);
  return {
    number: booking.number,
    place: placeOf(booking),
    until: formatTime(booking.end),
    overstay,
    left,
    leftLabel: overstay ? he.home.overstay : he.time.left(left),
  };
}

/** "היום", "מחר", "אתמול" or "יום ה׳, 10.12". */
export function dayLabel(date: LocalDate, today: LocalDate): string {
  if (date === today) return he.time.today;
  if (date === addDays(today, 1)) return he.time.tomorrow;
  if (date === addDays(today, -1)) return he.time.yesterday;
  const [, month, day] = date.split("-");
  const weekday = zonedParts(`${date}T12:00:00Z`).weekday;
  return he.time.dayDate(he.time.weekdays[weekday]!, `${Number(day)}.${Number(month)}`);
}

/**
 * A period as people say it: "היום, 19:00–23:00". An end at midnight stays
 * on the start's day ("–00:00"); a longer period names both days.
 */
export function periodLabel(start: string | Date, end: string | Date, now: Date): string {
  const today = localDate(now);
  const s = zonedParts(start);
  const e = zonedParts(end);
  const sameDay = e.date === s.date || (e.date === addDays(s.date, 1) && e.time === "00:00");
  if (sameDay) return he.time.range(dayLabel(s.date, today), s.time, e.time);
  return he.time.acrossDays(dayLabel(s.date, today), s.time, dayLabel(e.date, today), e.time);
}

/** Times only, for lists inside one day: "08:00–12:00, 14:00–18:00". */
export function timesLabel(periods: { start: string | Date; end: string | Date }[]): string {
  return periods.map((p) => `${formatTime(p.start)}–${formatTime(p.end)}`).join(", ");
}

/** The quick choices of "להאריך": half an hour, an hour, two hours, and the most there is. */
export function extendChoices(end: string | Date, limit: string | Date): Date[] {
  const max = toDate(limit);
  const steps = [30, 60, 120].map((m) => addMinutes(end, m)).filter((d) => d <= max);
  if (max > toDate(end) && !steps.some((d) => d.getTime() === max.getTime())) steps.push(max);
  return steps;
}

/**
 * Links for the three contact buttons (design 6.1). WhatsApp opens a chat
 * with the number; SMS opens an empty message; the call goes to the dialler.
 */
export function contactLinks(phone: string): { whatsapp: string; sms: string; tel: string } {
  const digits = phone.replace(/\D/g, "");
  const dial = phone.trim().startsWith("+") ? `+${digits}` : digits;
  return { whatsapp: `https://wa.me/${digits}`, sms: `sms:${dial}`, tel: `tel:${dial}` };
}
