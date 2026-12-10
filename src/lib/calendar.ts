// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { placeOf } from "@/lib/bookings";
import { he } from "@/strings/he";

/** What a calendar entry needs from a booking: no names, no phones. */
export type CalendarBooking = {
  id: string;
  number: string;
  floor?: string | null;
  entrance?: string | null;
  start: string;
  end: string;
  for_guest?: boolean;
};

/** A UTC time as iCalendar writes it: 20261210T080000Z. Zone-free, so safe here. */
function stamp(iso: string | Date): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Text with iCalendar's escapes (RFC 5545 3.3.11). */
function text(value: string): string {
  return value.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
}

/** A content line folded at 75 octets, never inside a letter (RFC 5545 3.1). */
function fold(line: string): string[] {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const octets = encoder.encode(char).length;
    const limit = lines.length === 0 ? 75 : 74; // a continuation starts with a space
    if (size + octets > limit) {
      lines.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += octets;
  }
  lines.push(current);
  return lines.map((part, index) => (index === 0 ? part : ` ${part}`));
}

/**
 * An .ics file with one event per booking ("הוספה ליומן", design 7.6 item 5). Times are
 * in UTC, so the phone's calendar shows them in its own zone. The event has the spot and
 * where it is, nothing about the owner.
 */
export function calendarFile(bookings: CalendarBooking[], now: Date): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//valet//booking//HE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const booking of bookings) {
    const place = placeOf(booking);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${booking.id}@valet`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(booking.start)}`,
      `DTEND:${stamp(booking.end)}`,
      `SUMMARY:${text(he.book.calendarTitle(booking.number, Boolean(booking.for_guest)))}`,
    );
    if (place) lines.push(`LOCATION:${text(place)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.flatMap(fold).join("\r\n") + "\r\n";
}

/** Saves the file; the phone offers to add it to the calendar. */
export function downloadCalendar(bookings: CalendarBooking[], now: Date): void {
  const blob = new Blob([calendarFile(bookings, now)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = bookings.length === 1 ? `parking-${bookings[0]!.number}.ics` : "parking.ics";
  document.body.append(link);
  link.click();
  link.remove();
  // Safari reads the link after click() returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
