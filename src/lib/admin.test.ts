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
import { DEFAULT_LIMITS } from "@/lib/limits";
import { adminBuilding, compareLabels, fitWithin, isHourMinute, polygonCenter, rectPolygon, whatsappLink } from "@/lib/admin";

function me(memberships: Partial<Schemas["MembershipOut"]>[]): Schemas["MeOut"] {
  return {
    user_id: "u1",
    full_name: "דנה",
    phone: null,
    email: "a@example.com",
    is_system_admin: false,
    aal: "aal2",
    theme: "toy",
    memberships: memberships.map((m, i) => ({
      building_id: `b${i}`,
      building_name: "הבניין",
      role: "resident",
      status: "active",
      spots: [],
      limits: DEFAULT_LIMITS,
      ...m,
    })),
  };
}

describe("adminBuilding", () => {
  it("finds an active building-admin membership only", () => {
    expect(adminBuilding(me([{ role: "resident" }]))).toBeNull();
    expect(adminBuilding(me([{ role: "building_admin", status: "suspended" }]))).toBeNull();
    expect(adminBuilding(me([{ role: "resident" }, { role: "building_admin" }]))?.building_id).toBe("b1");
  });
});

describe("compareLabels", () => {
  it("sorts numbers by value", () => {
    expect(["10", "2", "1א", "1"].sort(compareLabels)).toEqual(["1", "1א", "2", "10"]);
  });
});

describe("rectPolygon", () => {
  it("orders the corners and rounds to four decimals", () => {
    expect(rectPolygon([0.5, 0.6], [0.123456, 0.2])).toEqual([
      [0.1235, 0.2],
      [0.5, 0.2],
      [0.5, 0.6],
      [0.1235, 0.6],
    ]);
  });

  it("clamps a drag that leaves the image", () => {
    expect(rectPolygon([-0.2, 0.5], [0.3, 1.4])).toEqual([
      [0, 0.5],
      [0.3, 0.5],
      [0.3, 1],
      [0, 1],
    ]);
  });

  it("ignores a click without a drag", () => {
    expect(rectPolygon([0.4, 0.4], [0.401, 0.6])).toBeNull();
    expect(rectPolygon([0.4, 0.4], [0.4, 0.4])).toBeNull();
  });
});

describe("polygonCenter", () => {
  it("is the middle of the bounding box", () => {
    expect(polygonCenter([[0.1, 0.2], [0.5, 0.2], [0.5, 0.6], [0.1, 0.6]])).toEqual([0.3, 0.4]);
  });
});

describe("fitWithin", () => {
  it("scales the long side down", () => {
    expect(fitWithin(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin(1000, 5000, 2000)).toEqual({ width: 400, height: 2000 });
  });

  it("never scales up", () => {
    expect(fitWithin(800, 600, 2000)).toEqual({ width: 800, height: 600 });
  });
});

describe("whatsappLink", () => {
  it("encodes the text", () => {
    expect(whatsappLink("שלום & https://x.test/invite#a")).toBe(
      "https://wa.me/?text=%D7%A9%D7%9C%D7%95%D7%9D%20%26%20https%3A%2F%2Fx.test%2Finvite%23a",
    );
  });
});

describe("isHourMinute", () => {
  it("accepts HH:MM only", () => {
    expect(isHourMinute("07:00")).toBe(true);
    expect(isHourMinute("23:59")).toBe(true);
    expect(isHourMinute("24:00")).toBe(false);
    expect(isHourMinute("7:00")).toBe(false);
  });
});
