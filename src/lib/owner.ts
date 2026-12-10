// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";

export type OwnerData = {
  availability: Schemas["AvailabilityOut"];
  bookings: Schemas["SpotBookingOut"][];
};

/** An owner's spots with their free time and rules, and the bookings on them. */
export async function loadOwnerData(): Promise<ApiResult<OwnerData>> {
  const [availability, bookings] = await Promise.all([
    run(api.GET("/api/availability")),
    run(api.GET("/api/spots/bookings")),
  ]);
  if (!availability.ok) return availability;
  if (!bookings.ok) return bookings;
  return { ok: true, data: { availability: availability.data, bookings: bookings.data.bookings } };
}

/** A stretch of a spot's free time, as the API's withdraw takes it. */
export type FreeTime = { spotId: string; start: string; end: string };

/**
 * Shortening free time (design 7.5.5, web CR-33 row 5): the parts of `window` outside
 * [start, end), to withdraw. Null when the new times aren't inside the window, are in
 * the wrong order, or move a start that has passed.
 */
export function cutParts(window: FreeTime, start: Date, end: Date, now: Date): FreeTime[] | null {
  const from = new Date(window.start);
  const to = new Date(window.end);
  if (start < from || end > to || end <= start) return null;
  const started = from <= now;
  if (started && start.getTime() !== from.getTime()) return null;
  const parts: FreeTime[] = [];
  if (start > from) parts.push({ spotId: window.spotId, start: window.start, end: start.toISOString() });
  if (end < to) parts.push({ spotId: window.spotId, start: end.toISOString(), end: window.end });
  return parts;
}

/**
 * What publishing [start, end) added to a spot's free time: the parts no window had. The
 * undo after publishing takes back only these (design 11.1.6, web CR-33 row 1), since a
 * publish merges with the free time already there.
 */
export function addedParts(spotId: string, start: string, end: string, windows: { start: string; end: string }[]): FreeTime[] {
  let parts = [{ start: Date.parse(start), end: Date.parse(end) }];
  for (const window of windows) {
    const from = Date.parse(window.start);
    const to = Date.parse(window.end);
    parts = parts.flatMap((part) => {
      if (to <= part.start || from >= part.end) return [part];
      const kept = [];
      if (from > part.start) kept.push({ start: part.start, end: from });
      if (to < part.end) kept.push({ start: to, end: part.end });
      return kept;
    });
  }
  return parts.map((part) => ({
    spotId,
    start: new Date(part.start).toISOString(),
    end: new Date(part.end).toISOString(),
  }));
}
