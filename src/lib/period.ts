// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { addDays, addMinutes, floorSlot, formatTime, localDate, type LocalDate, type LocalTime } from "@/lib/time";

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
