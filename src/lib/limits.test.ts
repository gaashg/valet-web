// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import type { Schemas } from "@/lib/api/client";

import { nowWindow, NOW_WINDOW_MINUTES, SEARCH_WINDOW_MINUTES } from "./bookings";
import { DEFAULT_LIMITS, limitsOf, quantityMax, windowMinutes } from "./limits";

const limits = (max_booking_minutes: number, max_future_bookings = 4) => ({
  ...DEFAULT_LIMITS,
  max_booking_minutes,
  max_future_bookings,
});

describe("windowMinutes", () => {
  it("keeps a default the building allows", () => {
    expect(windowMinutes(SEARCH_WINDOW_MINUTES, DEFAULT_LIMITS)).toBe(180);
  });

  it("cuts it to the longest booking, in whole slots", () => {
    expect(windowMinutes(SEARCH_WINDOW_MINUTES, limits(120))).toBe(120);
    expect(windowMinutes(NOW_WINDOW_MINUTES, limits(45))).toBe(40);
    expect(windowMinutes(NOW_WINDOW_MINUTES, limits(5))).toBe(10);
  });
});

describe("quantityMax", () => {
  it("is never more than one person may hold", () => {
    expect(quantityMax(20, limits(720, 4))).toBe(4);
    expect(quantityMax(10, limits(720, 50))).toBe(10);
  });
});

describe("nowWindow", () => {
  it("starts on the current 10-minute slot and lasts the window", () => {
    const { start, end } = nowWindow(new Date("2026-12-10T06:07:30Z"), DEFAULT_LIMITS);
    expect(start.toISOString()).toBe("2026-12-10T06:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-10T07:00:00.000Z");
  });

  it("is never longer than the building's longest booking", () => {
    const { start, end } = nowWindow(new Date("2026-12-10T06:07:30Z"), limits(30));
    expect(start.toISOString()).toBe("2026-12-10T06:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-10T06:30:00.000Z");
  });
});

describe("limitsOf", () => {
  const me = (memberships: unknown[]) => ({ memberships }) as unknown as Schemas["MeOut"];

  it("reads the active membership's limits", () => {
    const own = limits(60, 2);
    expect(limitsOf(me([{ status: "pending" }, { status: "active", limits: own }]))).toEqual(own);
  });

  it("falls back to the defaults before the API sends them", () => {
    expect(limitsOf(me([{ status: "active" }]))).toEqual(DEFAULT_LIMITS);
    expect(limitsOf(me([]))).toEqual(DEFAULT_LIMITS);
  });
});
