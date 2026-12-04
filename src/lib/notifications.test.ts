// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { splitByDay, whenLabel } from "./notifications";

// Thursday 2026-12-10, 08:00 in Israel.
const now = new Date("2026-12-10T06:00:00Z");

describe("whenLabel", () => {
  it("counts minutes within the hour", () => {
    expect(whenLabel("2026-12-10T06:00:00Z", now)).toBe("עכשיו");
    expect(whenLabel("2026-12-10T05:55:00Z", now)).toBe("לפני 5 דק׳");
    expect(whenLabel("2026-12-10T05:00:30Z", now)).toBe("לפני 59 דק׳");
  });

  it("shows the local time earlier today, and the day before that", () => {
    expect(whenLabel("2026-12-10T04:30:00Z", now)).toBe("06:30");
    expect(whenLabel("2026-12-09T21:59:00Z", now)).toBe("אתמול, 23:59");
    expect(whenLabel("2026-12-07T10:00:00Z", now)).toBe("יום ב׳, 7.12, 12:00");
  });

  it("never shows a negative age when the clocks differ", () => {
    expect(whenLabel("2026-12-10T06:02:00Z", now)).toBe("עכשיו");
  });
});

describe("splitByDay", () => {
  it("splits on the local midnight, not UTC", () => {
    const items = [
      { id: "a", created_at: "2026-12-10T05:00:00Z" },
      { id: "b", created_at: "2026-12-09T22:30:00Z" }, // 00:30 in Israel, today
      { id: "c", created_at: "2026-12-09T21:30:00Z" }, // 23:30 yesterday
    ];
    const { today, earlier } = splitByDay(items, now);
    expect(today.map((i) => i.id)).toEqual(["a", "b"]);
    expect(earlier.map((i) => i.id)).toEqual(["c"]);
  });
});
