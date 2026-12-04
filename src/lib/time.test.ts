// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import {
  addDays,
  ceilSlot,
  clipPeriod,
  dayBounds,
  daysBetween,
  floorSlot,
  floorTime,
  formatTime,
  localDate,
  localPeriod,
  minutesUntil,
  weekdayOf,
  zonedInstant,
  zonedParts,
} from "./time";

const iso = (value: Date) => value.toISOString();

describe("zonedInstant", () => {
  it("uses winter time (UTC+2) and summer time (UTC+3)", () => {
    expect(iso(zonedInstant("2026-12-10", "08:00"))).toBe("2026-12-10T06:00:00.000Z");
    expect(iso(zonedInstant("2026-07-01", "08:00"))).toBe("2026-07-01T05:00:00.000Z");
  });

  it("round-trips every 10 minutes of both DST days", () => {
    for (const date of ["2027-03-26", "2026-10-25"]) {
      for (let minutes = 0; minutes < 24 * 60; minutes += 10) {
        const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
        const instant = zonedInstant(date, time);
        // 02:00–02:59 doesn't exist on the spring day; it moves forward an hour.
        const skipped = date === "2027-03-26" && time >= "02:00" && time < "03:00";
        const expected = skipped ? `03:${time.slice(3)}` : time;
        expect(zonedParts(instant)).toMatchObject({ date, time: expected });
      }
    }
  });

  it("picks the second 01:30 on the autumn day", () => {
    expect(iso(zonedInstant("2026-10-25", "01:30"))).toBe("2026-10-24T23:30:00.000Z");
  });
});

describe("zonedParts", () => {
  it("shows the local date, time and ISO weekday", () => {
    expect(zonedParts("2026-12-10T22:30:00Z")).toEqual({
      date: "2026-12-11",
      time: "00:30",
      hour: 0,
      minute: 30,
      weekday: 5,
    });
    expect(formatTime("2026-12-10T06:00:00Z")).toBe("08:00");
    expect(localDate("2026-12-10T21:59:00Z")).toBe("2026-12-10");
  });
});

describe("calendar dates", () => {
  it("adds days across months and DST", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-27", -2)).toBe("2027-03-25");
    expect(daysBetween("2026-12-28", "2027-01-03")).toBe(6);
    expect(weekdayOf("2026-12-10")).toBe(4);
    expect(weekdayOf("2026-12-13")).toBe(7);
  });

  it("gives DST days 23 and 25 hours", () => {
    const hours = (date: string) => {
      const { start, end } = dayBounds(date);
      return (end.getTime() - start.getTime()) / 3_600_000;
    };
    expect(hours("2027-03-26")).toBe(23);
    expect(hours("2026-10-25")).toBe(25);
    expect(hours("2026-12-10")).toBe(24);
  });
});

describe("slots", () => {
  it("rounds to 10 minutes", () => {
    expect(iso(floorSlot("2026-12-10T06:17:30Z"))).toBe("2026-12-10T06:10:00.000Z");
    expect(iso(ceilSlot("2026-12-10T06:17:30Z"))).toBe("2026-12-10T06:20:00.000Z");
    expect(iso(ceilSlot("2026-12-10T06:20:00Z"))).toBe("2026-12-10T06:20:00.000Z");
    expect(floorTime("17:58")).toBe("17:50");
  });

  it("counts minutes left, rounded up", () => {
    const now = new Date("2026-12-10T06:00:30Z");
    expect(minutesUntil("2026-12-10T06:42:00Z", now)).toBe(42);
    expect(minutesUntil("2026-12-10T05:00:00Z", now)).toBe(0);
  });
});

describe("localPeriod", () => {
  it("ends the next day when the end is not after the start", () => {
    const { start, end } = localPeriod("2026-12-10", "22:00", "02:00");
    expect(iso(start)).toBe("2026-12-10T20:00:00.000Z");
    expect(iso(end)).toBe("2026-12-11T00:00:00.000Z");
  });

  it("clips a period to a range", () => {
    const day = dayBounds("2026-12-10");
    const clipped = clipPeriod("2026-12-09T20:00:00Z", "2026-12-10T08:00:00Z", day.start, day.end);
    expect(clipped && iso(clipped.start)).toBe("2026-12-09T22:00:00.000Z");
    expect(clipPeriod("2026-12-08T00:00:00Z", "2026-12-08T01:00:00Z", day.start, day.end)).toBeNull();
  });
});
