// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { untilLabel } from "@/lib/bookings";
import { type Limits } from "@/lib/limits";
import {
  addDays,
  addMinutes,
  floorSlot,
  formatTime,
  isLocalTime,
  localDate,
  localPeriod,
  minutesBetween,
  SLOT_MINUTES,
  type LocalDate,
  type LocalTime,
} from "@/lib/time";
import { he } from "@/strings/he";

/** The period fields of search and the request form (components/period-fields.tsx). */
export type Day = "today" | "tomorrow" | "date";

export type PeriodValue = { day: Day; date: LocalDate; from: LocalTime; to: LocalTime };

/** Which chip a local date falls on. */
export function dayOf(date: LocalDate, today: LocalDate): Day {
  return date === today ? "today" : date === addDays(today, 1) ? "tomorrow" : "date";
}

/** The date the fields stand for. "Today" is the caller's, from the clock (CR-20). */
export function chosenDate(value: PeriodValue, today: LocalDate): LocalDate {
  return value.day === "today" ? today : value.day === "tomorrow" ? addDays(today, 1) : value.date;
}

/** Search's fields: today, from this slot, for `minutes`. The date chip starts two days ahead. */
export function searchPeriod(now: Date, minutes: number): PeriodValue {
  const start = floorSlot(now);
  return {
    day: "today",
    date: addDays(localDate(now), 2),
    from: formatTime(start),
    to: formatTime(addMinutes(start, minutes)),
  };
}

/**
 * The request form's fields. Search's link brings a period: kept while it hasn't
 * ended, from this slot if it has started. Otherwise from the next hour, for `minutes`.
 */
export function requestPeriod(now: Date, draft: { start?: Date; end?: Date }, minutes: number): PeriodValue {
  const today = localDate(now);
  const linked = draft.start && draft.end && draft.end > now ? { start: draft.start, end: draft.end } : null;
  const start = linked ? (linked.start > now ? linked.start : floorSlot(now)) : addMinutes(floorSlot(now), 60);
  const end = linked ? linked.end : addMinutes(start, minutes);
  const date = localDate(start);
  const day = dayOf(date, today);
  return { day, date: day === "date" ? date : addDays(today, 2), from: formatTime(start), to: formatTime(end) };
}

/** The latest end the building allows: its days ahead, counted from this slot (design 7.1). */
export function farthestEnd(now: Date, limits: Limits): Date {
  return addMinutes(floorSlot(now), limits.max_days_ahead * 24 * 60);
}

/** The last date the date field offers: the day of the last slot before the farthest end. */
export function lastDate(now: Date, limits: Limits): LocalDate {
  return localDate(addMinutes(farthestEnd(now, limits), -SLOT_MINUTES));
}

export type PeriodField = "date" | "from" | "to";

/** What is wrong with the fields, and which of them to mark. */
export type PeriodProblem = { fields: PeriodField[]; message: string };

/**
 * What the API would refuse in the fields, checked as they change, so the error shows
 * on the field: a date before today or past the building's days ahead, a period that
 * has ended, one longer than the longest booking, one that ends too far ahead, and for
 * a request (`startsAhead`), a start that has passed. Null when nothing is wrong, or
 * when a field is still empty. The checks and their order are the API's (booking_period).
 */
export function periodProblem(
  value: PeriodValue,
  today: LocalDate,
  now: Date,
  limits: Limits,
  startsAhead = false,
): PeriodProblem | null {
  const farthest = farthestEnd(now, limits);
  const tooFar = he.search.tooFar(untilLabel(farthest, now));
  const date = chosenDate(value, today);
  if (value.day === "date" && date) {
    if (date < today) return { fields: ["date"], message: he.errors.IN_THE_PAST };
    if (date > lastDate(now, limits)) return { fields: ["date"], message: tooFar };
  }
  if (!date || !isLocalTime(value.from) || !isLocalTime(value.to)) return null;
  const { start, end } = localPeriod(date, value.from, value.to);
  if (end <= now) return { fields: ["from", "to"], message: he.errors.IN_THE_PAST };
  const begins = start > floorSlot(now) ? start : floorSlot(now);
  if (minutesBetween(begins, end) > limits.max_booking_minutes) {
    return { fields: ["from", "to"], message: he.errors.BOOKING_TOO_LONG };
  }
  if (end > farthest) return { fields: start >= farthest ? ["from", "to"] : ["to"], message: tooFar };
  if (startsAhead && start <= now) return { fields: ["from"], message: he.errors.REQUEST_STARTED };
  return null;
}
