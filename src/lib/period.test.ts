// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { chosenDate, dayOf, requestPeriod, searchPeriod } from "./period";

// December in Jerusalem is UTC+2.
const NIGHT = new Date("2026-12-10T21:50:00Z"); // 23:50 on the 10th
const MORNING = new Date("2026-12-11T06:03:00Z"); // 08:03 on the 11th

describe("the period fields across midnight (CR-20)", () => {
  it("search starts today, from this slot", () => {
    expect(searchPeriod(NIGHT, 180)).toEqual({ day: "today", date: "2026-12-12", from: "23:50", to: "02:50" });
    expect(searchPeriod(MORNING, 180)).toEqual({ day: "today", date: "2026-12-13", from: "08:00", to: "11:00" });
  });

  it("'today' and 'tomorrow' mean the day of the clock, not of the screen", () => {
    const fields = searchPeriod(NIGHT, 180);
    expect(chosenDate(fields, "2026-12-10")).toBe("2026-12-10");
    expect(chosenDate(fields, "2026-12-11")).toBe("2026-12-11");
    expect(chosenDate({ ...fields, day: "tomorrow" }, "2026-12-11")).toBe("2026-12-12");
    expect(dayOf("2026-12-11", "2026-12-10")).toBe("tomorrow");
    expect(dayOf("2026-12-11", "2026-12-11")).toBe("today");
  });

  it("the request form keeps search's period until it ends", () => {
    // Tomorrow 19:00–23:00, seen the night before and again in the morning.
    const evening = { start: new Date("2026-12-11T17:00:00Z"), end: new Date("2026-12-11T21:00:00Z") };
    expect(requestPeriod(NIGHT, evening, 180)).toEqual({ day: "tomorrow", date: "2026-12-12", from: "19:00", to: "23:00" });
    expect(requestPeriod(MORNING, evening, 180)).toEqual({ day: "today", date: "2026-12-13", from: "19:00", to: "23:00" });

    // 23:00–01:00, after midnight: from this slot until its end.
    const late = { start: new Date("2026-12-10T21:00:00Z"), end: new Date("2026-12-10T23:00:00Z") };
    const pastMidnight = new Date("2026-12-10T22:13:00Z"); // 00:13 on the 11th
    expect(requestPeriod(pastMidnight, late, 180)).toEqual({ day: "today", date: "2026-12-13", from: "00:10", to: "01:00" });

    // Ended: the next hour, as with no link.
    expect(requestPeriod(MORNING, late, 180)).toEqual(requestPeriod(MORNING, {}, 180));
    expect(requestPeriod(MORNING, {}, 180)).toEqual({ day: "today", date: "2026-12-13", from: "09:00", to: "12:00" });
  });
});
