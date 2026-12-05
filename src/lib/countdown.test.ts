// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { countdown } from "./countdown";

describe("a toast's countdown (CR-22)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("ends after its time", () => {
    const done = vi.fn();
    countdown(8000, done);
    vi.advanceTimersByTime(7999);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledOnce();
  });

  it("doesn't count held time, and waits for every reason to go", () => {
    const done = vi.fn();
    const clock = countdown(8000, done);
    vi.advanceTimersByTime(3000);
    clock.hold("focus");
    clock.hold("hidden");
    vi.advanceTimersByTime(60_000);
    clock.release("focus");
    vi.advanceTimersByTime(60_000);
    expect(done).not.toHaveBeenCalled();
    clock.release("hidden");
    vi.advanceTimersByTime(4999);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledOnce();
  });

  it("a hold twice for one reason is released once", () => {
    const done = vi.fn();
    const clock = countdown(1000, done);
    clock.hold("pointer");
    clock.hold("pointer");
    clock.release("pointer");
    vi.advanceTimersByTime(1000);
    expect(done).toHaveBeenCalledOnce();
  });

  it("a cancelled one never ends, even when released", () => {
    const done = vi.fn();
    const clock = countdown(1000, done);
    clock.hold("focus");
    clock.cancel();
    clock.release("focus");
    vi.advanceTimersByTime(5000);
    expect(done).not.toHaveBeenCalled();
  });
});
