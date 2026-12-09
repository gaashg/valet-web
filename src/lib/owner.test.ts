// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { cutParts } from "./owner";

const window = { spotId: "s", start: "2026-12-10T14:00:00.000Z", end: "2026-12-10T20:00:00.000Z" };
const at = (time: string) => new Date(`2026-12-10T${time}:00.000Z`);
const before = at("10:00");

describe("cutParts", () => {
  it("withdraws what is cut at either end, or both", () => {
    expect(cutParts(window, at("14:00"), at("18:00"), before)).toEqual([
      { spotId: "s", start: "2026-12-10T18:00:00.000Z", end: window.end },
    ]);
    expect(cutParts(window, at("15:30"), at("20:00"), before)).toEqual([
      { spotId: "s", start: window.start, end: "2026-12-10T15:30:00.000Z" },
    ]);
    expect(cutParts(window, at("15:00"), at("19:00"), before)).toHaveLength(2);
    expect(cutParts(window, at("14:00"), at("20:00"), before)).toEqual([]);
  });

  it("refuses times outside the window or in the wrong order", () => {
    expect(cutParts(window, at("13:50"), at("18:00"), before)).toBeNull();
    expect(cutParts(window, at("14:00"), at("20:10"), before)).toBeNull();
    expect(cutParts(window, at("16:00"), at("16:00"), before)).toBeNull();
    expect(cutParts(window, at("17:00"), at("16:00"), before)).toBeNull();
  });

  it("keeps the start of free time that has begun", () => {
    expect(cutParts(window, at("16:00"), at("18:00"), at("15:00"))).toBeNull();
    expect(cutParts(window, at("14:00"), at("18:00"), at("15:00"))).toHaveLength(1);
  });
});
