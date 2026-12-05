// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { radioStep } from "./radio-keys";

describe("radioStep", () => {
  it("moves right to left: left and down go forward, right and up back", () => {
    expect(radioStep("ArrowLeft", 0, 3)).toBe(1);
    expect(radioStep("ArrowDown", 1, 3)).toBe(2);
    expect(radioStep("ArrowRight", 2, 3)).toBe(1);
    expect(radioStep("ArrowUp", 1, 3)).toBe(0);
  });

  it("wraps around at both ends", () => {
    expect(radioStep("ArrowLeft", 2, 3)).toBe(0);
    expect(radioStep("ArrowRight", 0, 3)).toBe(2);
  });

  it("goes to the first and the last with Home and End", () => {
    expect(radioStep("Home", 2, 3)).toBe(0);
    expect(radioStep("End", 0, 3)).toBe(2);
  });

  it("ignores other keys and empty groups", () => {
    expect(radioStep("Tab", 0, 3)).toBeNull();
    expect(radioStep("Enter", 0, 3)).toBeNull();
    expect(radioStep("ArrowLeft", 0, 0)).toBeNull();
  });
});
