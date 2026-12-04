// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { DEFAULT_THEME, parseTheme } from "@/lib/theme";

describe("parseTheme", () => {
  it("keeps a known theme and falls back otherwise", () => {
    expect(parseTheme("toy")).toBe("toy");
    expect(parseTheme("neon")).toBe(DEFAULT_THEME);
    expect(parseTheme(undefined)).toBe(DEFAULT_THEME);
  });
});
