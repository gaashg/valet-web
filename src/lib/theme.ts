// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// Design themes (design 11.3). The choice lives in the profile and in a
// cookie, so the server renders <html data-theme> with no flash.
// Only "toy" exists in the MVP. Add the phase 5 themes to THEMES.
export const THEMES = ["toy"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "toy";
export const THEME_COOKIE = "theme";

export function parseTheme(value: string | undefined | null): Theme {
  return (THEMES as readonly string[]).includes(value ?? "") ? (value as Theme) : DEFAULT_THEME;
}
