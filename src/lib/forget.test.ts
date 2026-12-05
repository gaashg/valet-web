// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { beforeEach, describe, expect, it, vi } from "vitest";

import { getJoinDraft, saveJoinDraft } from "@/lib/flow";
import { forgetThisPerson } from "@/lib/forget";
import { getInviteToken, saveInviteToken } from "@/lib/invite";
import { installBrowserStorage } from "@/test/storage";

beforeEach(() => {
  vi.unstubAllGlobals();
  installBrowserStorage();
  localStorage.setItem("valet.guestLinks", JSON.stringify({ p1: { token: "t", expires: "2099-01-01T00:00:00Z" } }));
  localStorage.setItem("valet.guestDevice", "device");
  saveInviteToken("tok");
  saveJoinDraft({ joinCode: "123456", buildingName: "הבניין", spots: ["12"] });
});

describe("forgetThisPerson", () => {
  it("forgets guest link tokens, the invite and the building code", () => {
    forgetThisPerson();
    expect(localStorage.getItem("valet.guestLinks")).toBeNull();
    expect(getInviteToken()).toBeNull();
    expect(getJoinDraft()).toBeNull();
  });

  it("keeps the guest device token: it isn't the person's", () => {
    forgetThisPerson();
    expect(localStorage.getItem("valet.guestDevice")).toBe("device");
  });

  it("can keep the invite", () => {
    forgetThisPerson({ keepInvite: true });
    expect(getInviteToken()).toBe("tok");
    expect(localStorage.getItem("valet.guestLinks")).toBeNull();
  });

  it("doesn't throw when storage is blocked", () => {
    const blocked = () => {
      throw new Error("SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    vi.stubGlobal("sessionStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    vi.stubGlobal("window", {
      get localStorage() {
        return blocked();
      },
    });
    expect(() => forgetThisPerson()).not.toThrow();
  });
});
