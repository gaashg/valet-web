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
    expect(parseTheme("meter")).toBe("meter");
    expect(parseTheme("neon")).toBe(DEFAULT_THEME);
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

/** The #rrggbb colours a [data-theme="..."] block sets, by name without the dashes. */
function themeColours(css: string, theme: string): Record<string, string> {
  const block = new RegExp(String.raw`\[data-theme="${theme}"\]\s*\{([^}]*)\}`).exec(css)?.[1] ?? "";
  return Object.fromEntries([...block.matchAll(/^\s*--([a-z0-9-]+):\s*(#[0-9a-f]{6})/gm)].map((m) => [m[1], m[2]]));
}

/** WCAG 2 contrast ratio of two #rrggbb colours. */
function contrast(a: string | undefined, b: string | undefined): number {
  if (!a || !b) return 0;
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (bl ?? 0);
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

describe("the theme blocks in globals.css", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

  it.each(THEMES)("%s sets every variable the default theme sets", (theme) => {
    expect(themeVariables(css, DEFAULT_THEME).length).toBeGreaterThan(20);
    expect(themeVariables(css, theme)).toEqual(themeVariables(css, DEFAULT_THEME));
  });

  // Text on each background a theme draws text on, at WCAG AA (4.5:1) for normal text.
  // Error text sits only on paper (cards, sheets): fields are never on the page.
  const TEXT_ON = [
    ["page-ink", "background"],
    ["page-muted", "background"],
    ["ink", "surface"],
    ["paper-muted", "surface"],
    ["danger", "surface"],
    ["ink", "accent"],
    ["chip-muted", "accent"],
    ["ink", "chip"],
    ["chip-muted", "chip"],
    ["primary-foreground", "primary"],
    ["free-foreground", "free"],
    ["urgent-foreground", "urgent"],
    ["secondary-foreground", "secondary"],
    ["nav-foreground", "nav"],
    ["nav-active", "nav"],
  ] as const;

  it.each(THEMES)("%s keeps every text colour at 4.5:1 or more on its background", (theme) => {
    const colours = themeColours(css, theme);
    const failing = TEXT_ON.flatMap(([text, background]) => {
      const ratio = contrast(colours[text], colours[background]);
      return ratio >= 4.5 ? [] : [`${text} on ${background}: ${ratio.toFixed(2)}`];
    });
    expect(failing).toEqual([]);
  });

  it("gives every theme a browser bar colour that matches its background", () => {
    for (const theme of THEMES) {
      const background = new RegExp(String.raw`\[data-theme="${theme}"\]\s*\{[^}]*--background:\s*(#[0-9a-f]{6})`).exec(css)?.[1];
      expect(THEME_COLORS[theme].toLowerCase()).toBe(background);
    }
  });
});
