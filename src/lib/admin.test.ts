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
import { he } from "@/strings/he";
import {
  adminBuilding,
  adminNeedsSecondFactor,
  arrowStep,
  changedSpots,
  cleanBuildingName,
  compareLabels,
  fitWithin,
  isAdmin,
  isHourMinute,
  looksLikeCode,
  markBox,
  MIDDLE_MARK,
  moveMark,
  pickForReplace,
  polygonCenter,
  rectPolygon,
  resizeMark,
  unsavedDrafts,
  whatsappLink,
  type Point,
} from "@/lib/admin";

function me(memberships: Partial<Schemas["MembershipOut"]>[]): Schemas["MeOut"] {
  return {
    user_id: "u1",
    full_name: "דנה",
    phone: null,
    email: "a@example.com",
    is_system_admin: false,
    aal: "aal2",
    mfa_stale: false,
    theme: "toy",
    privacy_version: 1,
    privacy_current: 1,
    adult_confirmed: true,
    email_change_locked_until: null,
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

describe("isAdmin and adminNeedsSecondFactor (open issue 16)", () => {
  it("counts a building admin in any status, and the system admin", () => {
    expect(isAdmin(me([{ role: "resident" }]))).toBe(false);
    expect(isAdmin(me([{ role: "building_admin", status: "suspended" }]))).toBe(true);
    expect(isAdmin({ ...me([]), is_system_admin: true })).toBe(true);
  });

  it("asks an admin for the second step, never a resident", () => {
    const admin = me([{ role: "building_admin" }]);
    expect(adminNeedsSecondFactor(admin)).toBe(false);
    expect(adminNeedsSecondFactor({ ...admin, aal: "aal1" })).toBe(true);
    expect(adminNeedsSecondFactor({ ...me([]), is_system_admin: true, aal: "aal1" })).toBe(true);
    expect(adminNeedsSecondFactor({ ...me([{ role: "resident" }]), aal: "aal1" })).toBe(false);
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

describe("plan marks without dragging (CR-14)", () => {
  const box = rectPolygon([0.2, 0.3], [0.3, 0.5])!;

  it("steps 1% with an arrow, 5% with Shift, and ignores other keys", () => {
    expect(arrowStep("ArrowRight", false)).toEqual([0.01, 0]);
    expect(arrowStep("ArrowUp", true)).toEqual([0, -0.05]);
    expect(arrowStep("Enter", false)).toBeNull();
  });

  it("moves a mark, and stops at the plan's edge", () => {
    expect(moveMark(box, [0.01, -0.05])).toEqual(rectPolygon([0.21, 0.25], [0.31, 0.45]));
    expect(markBox(moveMark(box, [-0.5, 0.9]))).toEqual([0, 80, 10, 20]);
  });

  it("resizes from the far corner, inside the plan and at least 1% a side", () => {
    expect(resizeMark(box, [0.05, -0.01])).toEqual(rectPolygon([0.2, 0.3], [0.35, 0.49]));
    expect(markBox(resizeMark(box, [-0.5, 0.9]))).toEqual([20, 30, 1, 70]);
  });

  it("starts a mark in the middle", () => {
    expect(markBox(MIDDLE_MARK)).toEqual([45, 45, 10, 10]);
  });
});

describe("unsaved marks (CR-15)", () => {
  const a: Point[] = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]];
  const b: Point[] = [[0.5, 0.5], [0.6, 0.5], [0.6, 0.6], [0.5, 0.6]];
  const map = (id: string, spots: { spot_id: string; polygon: Point[] }[]) =>
    ({ id, floor: id, width: 100, height: 100, image_url: null, spots: spots.map((s) => ({ ...s, number: s.spot_id })) }) as unknown as Schemas["MapOut"];

  it("lists the spots that changed, added or removed", () => {
    expect(changedSpots({ x: a, y: b }, { x: a, y: null, z: b })).toEqual(["y", "z"]);
    expect(changedSpots({ x: a }, { x: [...a] })).toEqual([]);
  });

  it("keeps only drafts that differ from a plan that still exists", () => {
    const maps = [map("m1", [{ spot_id: "x", polygon: a }]), map("m2", [])];
    const drafts = { m1: { x: a }, m2: { y: b }, gone: { x: b } };
    expect(unsavedDrafts(drafts, maps)).toEqual({ m2: { y: b } });
  });
});

describe("looksLikeCode", () => {
  const words = he.admin.settings.codeWords;
  it("warns on 4 digits in a row, a #, or a code word", () => {
    expect(looksLikeCode("הקוד לשער 1234", words)).toBe(true);
    expect(looksLikeCode("לחייג 4567# בשער", words)).toBe(true);
    expect(looksLikeCode("2580", words)).toBe(true);
    expect(looksLikeCode("#", words)).toBe(true);
    expect(looksLikeCode("הקוד נשלח בנפרד", words)).toBe(true);
  });
  it("stays quiet on plain directions", () => {
    expect(looksLikeCode("הכניסה מרחוב הגפן 5, קומה 1-", words)).toBe(false);
    expect(looksLikeCode("", words)).toBe(false);
    expect(looksLikeCode("חניה 123", words)).toBe(false);
  });
});

describe("pickForReplace (open issue 3)", () => {
  const spots = [
    { number: "7", holders: ["a"] },
    { number: "12", holders: ["a", "b"] },
    { number: "15", holders: ["b"] },
    { number: "20", holders: [] },
    { number: "21", holders: ["c"] },
  ];

  it("picks the holders' other spots too, in the list's order", () => {
    expect(pickForReplace([], "7", spots)).toEqual(["7", "12"]);
    expect(pickForReplace([], "12", spots)).toEqual(["7", "12", "15"]);
  });

  it("keeps what was picked, and adds only the spot itself when it has no holder", () => {
    expect(pickForReplace(["21"], "20", spots)).toEqual(["20", "21"]);
  });

  it("re-adds nothing the admin unpicked, unless a new pick shares a holder", () => {
    const picked = pickForReplace([], "7", spots).filter((n) => n !== "12");
    expect(picked).toEqual(["7"]);
    expect(pickForReplace(picked, "21", spots)).toEqual(["7", "21"]);
  });
});

describe("cleanBuildingName", () => {
  it("keeps what the server keeps", () => {
    expect(cleanBuildingName("  הרצל   12 ")).toBe("הרצל 12");
    expect(cleanBuildingName("building 1")).toBe("building 1");
    expect(cleanBuildingName("א".repeat(60))).toBe("א".repeat(60));
  });

  it("refuses what the server refuses", () => {
    expect(cleanBuildingName("א")).toBeNull();
    expect(cleanBuildingName("   ")).toBeNull();
    expect(cleanBuildingName("א".repeat(61))).toBeNull();
    expect(cleanBuildingName("הרצל 12\nBcc: x")).toBeNull();
    expect(cleanBuildingName("\u202eהרצל 12")).toBeNull();
    expect(cleanBuildingName("הרצל\u200f 12")).toBeNull();
  });
});
