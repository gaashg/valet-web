// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { calendarFile } from "@/lib/calendar";
import { he } from "@/strings/he";

const now = new Date("2026-12-10T08:03:21.456Z");
const booking = {
  id: "b1",
  number: "12",
  floor: "-1",
  entrance: "ב",
  start: "2026-12-10T17:00:00+00:00",
  end: "2026-12-10T21:00:00Z",
};

describe("calendarFile", () => {
  it("writes one event per booking, in UTC, with CRLF line ends", () => {
    const file = calendarFile([booking, { ...booking, id: "b2", number: "7", floor: null, entrance: null }], now);
    const lines = file.split("\r\n");
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines.at(-2)).toBe("END:VCALENDAR");
    expect(lines.at(-1)).toBe("");
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(2);
    expect(lines).toContain("UID:b1@valet");
    expect(lines).toContain("DTSTAMP:20261210T080321Z");
    expect(lines).toContain("DTSTART:20261210T170000Z");
    expect(lines).toContain("DTEND:20261210T210000Z");
    expect(lines).toContain(`SUMMARY:${he.book.calendarTitle("12", false)}`);
    expect(lines).toContain(`LOCATION:${he.place.floor("-1")}\\, ${he.place.entrance("ב")}`);
    expect(lines.filter((l) => l.startsWith("LOCATION:"))).toHaveLength(1); // spot 7 has none
    expect(file).not.toMatch(/\r(?!\n)|(?<!\r)\n/);
  });

  it("names a guest's booking", () => {
    const file = calendarFile([{ ...booking, for_guest: true }], now);
    expect(file).toContain(`SUMMARY:${he.book.calendarTitle("12", true)}`);
  });

  it("escapes and folds long Hebrew text at 75 octets without splitting a letter", () => {
    const long = { ...booking, entrance: "ראשית; ".repeat(12) };
    const lines = calendarFile([long], now).split("\r\n");
    const at = lines.findIndex((l) => l.startsWith("LOCATION:"));
    const folded = [lines[at]!];
    for (let i = at + 1; lines[i]!.startsWith(" "); i++) folded.push(lines[i]!);
    expect(folded.length).toBeGreaterThan(1);
    for (const line of folded) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    const joined = folded.map((l, i) => (i === 0 ? l : l.slice(1))).join("");
    expect(joined).toBe(`LOCATION:${he.place.floor("-1")}\\, ${he.place.entrance("ראשית\\; ".repeat(12))}`);
    expect(joined).not.toContain("\uFFFD");
  });
});
