// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/lib/api/client";
import { DEFAULT_LIMITS } from "@/lib/limits";
import {
  clearJoinDraft,
  firstName,
  getJoinDraft,
  initialOf,
  isPhone,
  passwordProblem,
  pathFor,
  saveJoinDraft,
} from "@/lib/flow";
import { installBrowserStorage } from "@/test/storage";

type Status = Schemas["MembershipOut"]["status"];

function me(...statuses: Status[]): Schemas["MeOut"] {
  return {
    user_id: "u1",
    full_name: "דנה לוי",
    phone: null,
    email: "a@example.com",
    is_system_admin: false,
    aal: "aal1",
    mfa_stale: false,
    theme: "toy",
    privacy_version: 1,
    privacy_current: 1,
    adult_confirmed: true,
    memberships: statuses.map((status, index) => ({
      building_id: `b${index}`,
      building_name: "הבניין",
      role: "resident",
      status,
      spots: [],
      limits: DEFAULT_LIMITS,
    })),
  };
}

describe("pathFor", () => {
  it("sends someone with no building to the signup steps", () => {
    expect(pathFor(me(), false)).toBe("/signup/building");
    expect(pathFor(me(), true)).toBe("/signup/details");
  });

  it("sends a pending resident to the waiting screen", () => {
    expect(pathFor(me("pending"), false)).toBe("/pending");
    expect(pathFor(me("pending"), true)).toBe("/pending");
  });

  it("lets an active resident in, even with another membership", () => {
    expect(pathFor(me("active"), false)).toBe("/");
    expect(pathFor(me("left", "active"), false)).toBe("/");
  });

  it("blocks suspended residents and residents who left", () => {
    expect(pathFor(me("suspended"), false)).toBe("/inactive");
    expect(pathFor(me("left"), true)).toBe("/inactive");
  });

  it("asks a member to agree to the privacy policy first, and again when it changes", () => {
    const never = { ...me("active"), privacy_version: null, adult_confirmed: false };
    expect(pathFor(never, false)).toBe("/consent");
    expect(pathFor({ ...never, memberships: me("pending").memberships }, false)).toBe("/consent");
    // The API's current version, from /api/me (open issue 29).
    expect(pathFor({ ...me("active"), privacy_current: 2 }, false)).toBe("/consent");
    expect(pathFor({ ...me("active"), privacy_version: 2, privacy_current: 2 }, false)).toBe("/");
  });

  it("doesn't ask before joining or after leaving: signup asks in its last step", () => {
    const never = { privacy_version: null, adult_confirmed: false };
    expect(pathFor({ ...me(), ...never }, true)).toBe("/signup/details");
    expect(pathFor({ ...me("left"), ...never }, false)).toBe("/inactive");
    expect(pathFor({ ...me("suspended"), ...never }, false)).toBe("/inactive");
  });
});

describe("names", () => {
  it("takes the first letter and the first name", () => {
    expect(initialOf("  דנה לוי ")).toBe("ד");
    expect(firstName("דנה  לוי")).toBe("דנה");
  });

  it("handles a missing name", () => {
    expect(initialOf(null)).toBe("");
    expect(initialOf("   ")).toBe("");
    expect(firstName(undefined)).toBe("");
  });
});

describe("passwordProblem", () => {
  it("needs at least 10 characters, with no other rules", () => {
    expect(passwordProblem("123456789")).toBe("short");
    expect(passwordProblem("1234567890")).toBeNull();
    expect(passwordProblem("אאאאאאאאאא")).toBeNull();
  });

  it("rejects more than 72 bytes", () => {
    expect(passwordProblem("a".repeat(72))).toBeNull();
    expect(passwordProblem("a".repeat(73))).toBe("long");
    expect(passwordProblem("א".repeat(37))).toBe("long"); // 2 bytes each
  });
});

describe("isPhone", () => {
  it.each(["0501234567", "050-123-4567", "+972 50 123 4567", "(03) 123-4567"])("accepts %s", (value) => {
    expect(isPhone(value)).toBe(true);
  });

  it.each(["", "12345678", "050-ABC-4567", "+972+501234567", "1".repeat(16)])("rejects %s", (value) => {
    expect(isPhone(value)).toBe(false);
  });
});

describe("join draft", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    installBrowserStorage();
  });

  it("keeps the draft for the next step", () => {
    const draft = { joinCode: "ABCD2345", buildingName: "הבניין", spots: ["12"] };
    saveJoinDraft(draft);
    expect(getJoinDraft()).toEqual(draft);
    clearJoinDraft();
    expect(getJoinDraft()).toBeNull();
  });

  it("ignores a broken draft", () => {
    sessionStorage.setItem("valet.join", "{not json");
    expect(getJoinDraft()).toBeNull();
    sessionStorage.setItem("valet.join", JSON.stringify({ joinCode: 5 }));
    expect(getJoinDraft()).toBeNull();
  });

  // CR-28: some privacy settings block storage; step 2's "הבא" must still work.
  it("keeps the draft in memory when storage is blocked", () => {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.stubGlobal("sessionStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    const draft = { joinCode: "ABCD2345", buildingName: "הבניין", spots: [] };
    expect(() => saveJoinDraft(draft)).not.toThrow();
    expect(getJoinDraft()).toEqual(draft);
    clearJoinDraft();
    expect(getJoinDraft()).toBeNull();
  });
});
