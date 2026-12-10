// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it, vi } from "vitest";

import type { ApiResult } from "@/lib/api/client";
import { FRESH_CODE_REQUIRED, retryWithFreshCode } from "@/lib/fresh-code";

const fresh: ApiResult<number> = { ok: false, status: 403, code: FRESH_CODE_REQUIRED };
const done: ApiResult<number> = { ok: true, data: 1 };

function answers(...results: ApiResult<number>[]) {
  return vi.fn(async () => results.shift() ?? done);
}

describe("retryWithFreshCode (open issue 21)", () => {
  it("doesn't ask when the action needs no new code", async () => {
    const ask = vi.fn(async () => true);
    expect(await retryWithFreshCode(answers(done), ask)).toEqual(done);
    const other: ApiResult<number> = { ok: false, status: 403, code: "MFA_STALE" };
    expect(await retryWithFreshCode(answers(other), ask)).toEqual(other);
    expect(ask).not.toHaveBeenCalled();
  });

  it("asks for a code, then runs the action once more", async () => {
    const action = answers(fresh, done);
    expect(await retryWithFreshCode(action, async () => true)).toEqual(done);
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("keeps the first answer when the code is cancelled", async () => {
    const action = answers(fresh);
    expect(await retryWithFreshCode(action, async () => false)).toEqual(fresh);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("asks only once, even if the second try is refused again", async () => {
    const ask = vi.fn(async () => true);
    expect(await retryWithFreshCode(answers(fresh, fresh), ask)).toEqual(fresh);
    expect(ask).toHaveBeenCalledTimes(1);
  });
});
