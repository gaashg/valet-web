// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { DEFAULT_THEME, parseTheme, THEME_COLORS, themeCookie, THEMES } from "@/lib/theme";

describe("parseTheme", () => {
  it("keeps a known theme and falls back otherwise", () => {
    expect(parseTheme("toy")).toBe("toy");
    expect(parseTheme("ticket")).toBe("ticket");
    expect(parseTheme("seventies")).toBe("seventies");
    expect(parseTheme("neon")).toBe(DEFAULT_THEME);
    // Known to the API, not built here yet.
    expect(parseTheme("meter")).toBe(DEFAULT_THEME);
    expect(parseTheme(undefined)).toBe(DEFAULT_THEME);
  });
});

describe("themeCookie", () => {
  it("lasts a year for the whole site, and is Secure over https", () => {
    expect(themeCookie("ticket", true)).toBe("theme=ticket; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
    expect(themeCookie("toy", false)).toBe("theme=toy; Path=/; Max-Age=31536000; SameSite=Lax");
  });
});

/** The variables a [data-theme="..."] block in globals.css sets. */
function themeVariables(css: string, theme: string): string[] {
  const block = new RegExp(String.raw`\[data-theme="${theme}"\]\s*\{([^}]*)\}`).exec(css)?.[1] ?? "";
  return [...block.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((match) => match[1] ?? "").sort();
}

describe("the theme blocks in globals.css", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

  it.each(THEMES)("%s sets every variable the default theme sets", (theme) => {
    expect(themeVariables(css, DEFAULT_THEME).length).toBeGreaterThan(20);
    expect(themeVariables(css, theme)).toEqual(themeVariables(css, DEFAULT_THEME));
  });

  it("gives every theme a browser bar colour that matches its background", () => {
    for (const theme of THEMES) {
      const background = new RegExp(String.raw`\[data-theme="${theme}"\]\s*\{[^}]*--background:\s*(#[0-9a-f]{6})`).exec(css)?.[1];
      expect(THEME_COLORS[theme].toLowerCase()).toBe(background);
    }
  });
});
