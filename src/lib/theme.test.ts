import { describe, expect, it } from "vitest";

import { DEFAULT_THEME, parseTheme } from "@/lib/theme";

describe("parseTheme", () => {
  it("keeps a known theme and falls back otherwise", () => {
    expect(parseTheme("toy")).toBe("toy");
    expect(parseTheme("neon")).toBe(DEFAULT_THEME);
    expect(parseTheme(undefined)).toBe(DEFAULT_THEME);
  });
});
