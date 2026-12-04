// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// Times in the app (design 11.5): the API sends and takes UTC instants, and
// the screens show and pick wall-clock times in the building's zone. Every
// building is in Israel for now, so the zone is fixed here. Intl does the
// zone math, so no time-zone data ships with the app.

export const ZONE = "Asia/Jerusalem";
export const SLOT_MINUTES = 10;
export const MINUTE_MS = 60_000;
const SLOT_MS = SLOT_MINUTES * MINUTE_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** A local calendar date, "YYYY-MM-DD". */
export type LocalDate = string;
/** A local wall-clock time, "HH:MM" in 24 hours. */
export type LocalTime = string;

export type ZonedParts = {
  date: LocalDate;
  time: LocalTime;
  hour: number;
  minute: number;
  /** ISO weekday: 1 = Monday ... 7 = Sunday, as the API's rules use. */
  weekday: number;
};

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

export function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}

function rawParts(instant: Date): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of partsFormat.formatToParts(instant)) out[part.type] = part.value;
  return out;
}

/** The wall clock in the building's zone at an instant. */
export function zonedParts(value: Date | string | number): ZonedParts {
  const p = rawParts(toDate(value));
  const hour = Number(p.hour) % 24;
  const minute = Number(p.minute);
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    time: `${pad(hour)}:${pad(minute)}`,
    hour,
    minute,
    weekday: WEEKDAYS[p.weekday!] ?? 0,
  };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** How far the zone's wall clock is ahead of UTC at an instant, in ms. */
function offsetAt(ms: number): number {
  const p = rawParts(new Date(ms));
  const wall = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour) % 24,
    Number(p.minute),
    Number(p.second),
  );
  return wall - Math.floor(ms / 1000) * 1000;
}

/**
 * The instant of a local date and time. A time the clock skips in spring
 * lands just after the jump; a time that happens twice in autumn is the
 * second one.
 */
export function zonedInstant(date: LocalDate, time: LocalTime): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const [h, mi] = time.split(":").map(Number) as [number, number];
  const wall = Date.UTC(y, m - 1, d, h, mi);
  let guess = wall - offsetAt(wall);
  guess = wall - offsetAt(guess);
  return new Date(guess);
}

/** The local date in the building's zone. */
export function localDate(value: Date | string | number): LocalDate {
  return zonedParts(value).date;
}

/** "HH:MM" in the building's zone. */
export function formatTime(value: Date | string | number): LocalTime {
  return zonedParts(value).time;
}

/** A local date moved by whole days. Calendar math only, so DST doesn't matter. */
export function addDays(date: LocalDate, days: number): LocalDate {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const next = new Date(Date.UTC(y, m - 1, d) + days * DAY_MS);
  return next.toISOString().slice(0, 10);
}

/** Whole days from one local date to another. */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  const ms = (date: LocalDate) => {
    const [y, m, d] = date.split("-").map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(to) - ms(from)) / DAY_MS);
}

/** The ISO weekday of a local date: 1 = Monday ... 7 = Sunday. */
export function weekdayOf(date: LocalDate): number {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return js === 0 ? 7 : js;
}

/** Slots are 10 minutes from the hour. Israel's offset is whole hours, so UTC slots match local ones. */
export function floorSlot(value: Date | string | number): Date {
  return new Date(Math.floor(toDate(value).getTime() / SLOT_MS) * SLOT_MS);
}

export function ceilSlot(value: Date | string | number): Date {
  return new Date(Math.ceil(toDate(value).getTime() / SLOT_MS) * SLOT_MS);
}

export function addMinutes(value: Date | string | number, minutes: number): Date {
  return new Date(toDate(value).getTime() + minutes * MINUTE_MS);
}

/** Whole minutes left until `end`, rounded up; 0 once it has passed. */
export function minutesUntil(end: Date | string | number, now: Date): number {
  return Math.max(0, Math.ceil((toDate(end).getTime() - now.getTime()) / MINUTE_MS));
}

/** Minutes between two instants. */
export function minutesBetween(start: Date | string | number, end: Date | string | number): number {
  return Math.round((toDate(end).getTime() - toDate(start).getTime()) / MINUTE_MS);
}

/** The start and end of a local day, as instants (23 or 25 hours on DST days). */
export function dayBounds(date: LocalDate): { start: Date; end: Date } {
  return { start: zonedInstant(date, "00:00"), end: zonedInstant(addDays(date, 1), "00:00") };
}

/** "HH:MM" from an <input type="time">, or null. */
export function isLocalTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** "HH:MM" rounded down to 10 minutes, as the server does with a start. */
export function floorTime(value: LocalTime): LocalTime {
  const [h, m] = value.split(":").map(Number) as [number, number];
  return `${pad(h)}:${pad(m - (m % SLOT_MINUTES))}`;
}

/**
 * A local period: a date and two times. An end at or before the start ends
 * the next day, as "22:00–02:00" means.
 */
export function localPeriod(date: LocalDate, from: LocalTime, to: LocalTime): { start: Date; end: Date } {
  const endDate = to <= from ? addDays(date, 1) : date;
  return { start: zonedInstant(date, from), end: zonedInstant(endDate, to) };
}

/** The part of [start, end) inside [from, to), or null. */
export function clipPeriod(
  start: Date | string,
  end: Date | string,
  from: Date,
  to: Date,
): { start: Date; end: Date } | null {
  const s = Math.max(toDate(start).getTime(), from.getTime());
  const e = Math.min(toDate(end).getTime(), to.getTime());
  return s < e ? { start: new Date(s), end: new Date(e) } : null;
}
