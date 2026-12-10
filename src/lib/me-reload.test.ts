// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it, vi } from "vitest";

import { isAccessChange, meEpoch, reloadMe, subscribeMeReload } from "./me-reload";

describe("reloadMe", () => {
  it("tells every listener, and moves the epoch", () => {
    const listener = vi.fn();
    const stop = subscribeMeReload(listener);
    const before = meEpoch();
    reloadMe(1_000_000);
    expect(meEpoch()).toBe(before + 1);
    expect(listener).toHaveBeenCalledOnce();
    stop();
    reloadMe(2_000_000);
    expect(listener).toHaveBeenCalledOnce();
  });

  it("asks once for calls that fail together", () => {
    reloadMe(3_000_000);
    const after = meEpoch();
    reloadMe(3_000_500);
    reloadMe(3_001_900);
    expect(meEpoch()).toBe(after);
    reloadMe(3_002_000);
    expect(meEpoch()).toBe(after + 1);
  });
});

describe("isAccessChange", () => {
  it("knows the codes that mean the person's access changed", () => {
    const codes = ["NOT_ACTIVE_MEMBER", "NO_BUILDING", "FORBIDDEN", "CONSENT_REQUIRED", "MFA_REQUIRED"];
    expect(codes.map(isAccessChange)).toEqual([true, true, true, true, true]);
    expect(["SPOT_TAKEN", "UNAUTHENTICATED", null, 403].map(isAccessChange)).toEqual([false, false, false, false]);
  });
});
