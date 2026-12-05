// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it, vi } from "vitest";

import { anyStale, markStale, retryStale, subscribeStale } from "./stale";

describe("stale loaders", () => {
  it("are marked, retried together and cleared", () => {
    const heard = vi.fn();
    const stop = subscribeStale(heard);
    const first = vi.fn();
    const second = vi.fn();
    expect(anyStale()).toBe(false);

    const clearFirst = markStale(first);
    const clearSecond = markStale(second);
    expect(anyStale()).toBe(true);
    expect(heard).toHaveBeenCalledTimes(2);

    retryStale();
    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();

    clearFirst();
    clearFirst();
    expect(heard).toHaveBeenCalledTimes(3);
    expect(anyStale()).toBe(true);
    clearSecond();
    expect(anyStale()).toBe(false);
    stop();
  });
});
