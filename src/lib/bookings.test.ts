// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { DEFAULT_LIMITS } from "./limits";

import {
  activeView,
  contactLinks,
  currentBooking,
  dayLabel,
  extendChoices,
  freeNow,
  groupByPhase,
  periodLabel,
  phaseOf,
  placeOf,
  untilLabel,
} from "./bookings";

// Thursday 2026-12-10, 08:00 in Israel.
const now = new Date("2026-12-10T06:00:00Z");

const booking = (start: string, end: string, status: "confirmed" | "active" | "completed" | "cancelled" = "confirmed") => ({
  start,
  end,
  status,
});

describe("phaseOf", () => {
  it("treats a started confirmed booking as running", () => {
    expect(phaseOf(booking("2026-12-10T05:50:00Z", "2026-12-10T07:00:00Z"), now)).toBe("running");
    expect(phaseOf(booking("2026-12-10T06:10:00Z", "2026-12-10T07:00:00Z"), now)).toBe("upcoming");
    expect(phaseOf(booking("2026-12-10T05:00:00Z", "2026-12-10T07:00:00Z", "completed"), now)).toBe("past");
  });

  it("groups and orders the history", () => {
    const list = [
      booking("2026-12-09T06:00:00Z", "2026-12-09T07:00:00Z", "completed"),
      booking("2026-12-12T06:00:00Z", "2026-12-12T07:00:00Z"),
      booking("2026-12-08T06:00:00Z", "2026-12-08T07:00:00Z", "cancelled"),
      booking("2026-12-11T06:00:00Z", "2026-12-11T07:00:00Z"),
      booking("2026-12-10T05:00:00Z", "2026-12-10T09:00:00Z", "active"),
      booking("2026-12-10T05:30:00Z", "2026-12-10T07:00:00Z", "active"),
    ];
    const groups = groupByPhase(list, now);
    expect(groups.running.map((b) => b.end)).toEqual(["2026-12-10T07:00:00Z", "2026-12-10T09:00:00Z"]);
    expect(groups.upcoming.map((b) => b.start)).toEqual(["2026-12-11T06:00:00Z", "2026-12-12T06:00:00Z"]);
    expect(groups.past.map((b) => b.start)).toEqual(["2026-12-09T06:00:00Z", "2026-12-08T06:00:00Z"]);
    expect(currentBooking(list, now)?.end).toBe("2026-12-10T07:00:00Z");
    expect(currentBooking([], now)).toBeNull();
  });
});

describe("labels", () => {
  it("names days", () => {
    expect(dayLabel("2026-12-10", "2026-12-10")).toBe("היום");
    expect(dayLabel("2026-12-11", "2026-12-10")).toBe("מחר");
    expect(dayLabel("2026-12-09", "2026-12-10")).toBe("אתמול");
    expect(dayLabel("2026-12-13", "2026-12-10")).toBe("יום א׳, 13.12");
  });

  it("says a period the way people do", () => {
    expect(periodLabel("2026-12-11T17:00:00Z", "2026-12-11T21:00:00Z", now)).toBe("מחר, 19:00–23:00");
    expect(periodLabel("2026-12-10T20:00:00Z", "2026-12-10T22:00:00Z", now)).toBe("היום, 22:00–00:00");
    expect(periodLabel("2026-12-10T20:00:00Z", "2026-12-11T06:00:00Z", now)).toBe("היום 22:00 – מחר 08:00");
  });

  it("joins floor and entrance", () => {
    expect(placeOf({ floor: "-1", entrance: "B" })).toBe("קומה -1, כניסה B");
    expect(placeOf({ floor: null, entrance: "צפונית" })).toBe("כניסה צפונית");
    expect(placeOf({})).toBe("");
  });
});

// CR-34: the one place that says what the running booking's card shows.
describe("activeView", () => {
  const running = { number: "12", floor: "-1", entrance: null, end: "2026-12-10T07:30:00Z", status: "active" as const };

  it("counts the time left, and says where and until when", () => {
    expect(activeView(running, now)).toEqual({
      number: "12",
      place: "קומה -1",
      until: "09:30",
      overstay: false,
      left: 90,
      leftLabel: "עוד שעה ו-30 דק׳",
    });
  });

  it("is overstay once the end has passed, even before the server says so", () => {
    const view = activeView({ ...running, end: "2026-12-10T06:00:00Z" }, now);
    expect(view).toMatchObject({ overstay: true, left: 0, leftLabel: "הזמן נגמר" });
  });

  it("is overstay when the server says so", () => {
    expect(activeView({ ...running, status: "overstay" }, now)).toMatchObject({ overstay: true, left: 0 });
  });
});

describe("extendChoices", () => {
  const end = "2026-12-10T16:00:00Z";
  const at = (iso: string) => new Date(iso).getTime();

  it("offers half an hour, an hour, two hours and the limit", () => {
    expect(extendChoices(end, "2026-12-10T20:00:00Z").map((d) => d.getTime())).toEqual([
      at("2026-12-10T16:30:00Z"),
      at("2026-12-10T17:00:00Z"),
      at("2026-12-10T18:00:00Z"),
      at("2026-12-10T20:00:00Z"),
    ]);
  });

  it("stops at the limit without repeating it", () => {
    expect(extendChoices(end, "2026-12-10T17:00:00Z").map((d) => d.getTime())).toEqual([
      at("2026-12-10T16:30:00Z"),
      at("2026-12-10T17:00:00Z"),
    ]);
    expect(extendChoices(end, "2026-12-10T16:10:00Z").map((d) => d.getTime())).toEqual([at("2026-12-10T16:10:00Z")]);
  });
});

describe("contactLinks", () => {
  it("builds WhatsApp, SMS and call links without a message body", () => {
    expect(contactLinks("+972 50-123-4567")).toEqual({
      whatsapp: "https://wa.me/972501234567",
      sms: "sms:+972501234567",
      tel: "tel:+972501234567",
    });
  });
});

describe("freeNow", () => {
  // 08:00 in Jerusalem (winter, UTC+2).
  const start = "2026-12-10T06:00:00Z";
  const spot = (number: string, free: [string, string][], floor: string | null = null) => ({
    spot_id: `id-${number}`,
    number,
    floor,
    entrance: null,
    full: false,
    free_minutes: 0,
    free: free.map(([s, e]) => ({ start: s, end: e })),
  });

  it("keeps the spots free from the start for the next hour, longest free first", () => {
    const spots = [
      spot("3", [["2026-12-10T06:00:00Z", "2026-12-10T09:00:00Z"]]),
      spot("7", [["2026-12-10T06:00:00Z", "2026-12-10T18:00:00Z"]], "-1"),
      // Free only for half an hour, then later: not "now".
      spot("9", [["2026-12-10T06:00:00Z", "2026-12-10T06:30:00Z"], ["2026-12-10T08:00:00Z", "2026-12-10T18:00:00Z"]]),
      // Free from 09:00: not "now".
      spot("12", [["2026-12-10T07:00:00Z", "2026-12-10T18:00:00Z"]]),
    ];
    expect(freeNow({ start, spots }, DEFAULT_LIMITS)).toEqual([
      { spot_id: "id-7", number: "7", place: "קומה -1", until: "2026-12-10T18:00:00Z" },
      { spot_id: "id-3", number: "3", place: "", until: "2026-12-10T09:00:00Z" },
    ]);
  });

  it("asks for less than an hour when the building's longest booking is shorter", () => {
    const spots = [spot("9", [["2026-12-10T06:00:00Z", "2026-12-10T06:30:00Z"]])];
    expect(freeNow({ start, spots }, { ...DEFAULT_LIMITS, max_booking_minutes: 30 })).toHaveLength(1);
  });
});

describe("untilLabel", () => {
  const now = new Date("2026-12-10T14:20:00Z"); // 16:20 in Jerusalem

  it("gives the time today, and names another day", () => {
    expect(untilLabel("2026-12-10T17:00:00Z", now)).toBe("19:00");
    expect(untilLabel("2026-12-11T02:20:00Z", now)).toBe("מחר, 04:20");
  });

  it("keeps midnight on today", () => {
    expect(untilLabel("2026-12-10T22:00:00Z", now)).toBe("00:00");
  });
});
