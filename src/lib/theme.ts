// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// Design themes (design 11.3). The choice lives in the profile and in a cookie,
// so the server renders <html data-theme> with no flash. The API knows all four
// names, and so does this app.
export const THEMES = ["toy", "ticket", "seventies", "meter"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "toy";
export const THEME_COOKIE = "theme";

/** A year. The profile keeps the choice too, and wins after each login. */
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Each theme's page colour, for the browser's bar (<meta name="theme-color">). */
export const THEME_COLORS: Record<Theme, string> = {
  toy: "#BFE0FF",
  ticket: "#2340C8",
  seventies: "#3B2416",
  meter: "#DADBD6",
};

export function parseTheme(value: string | undefined | null): Theme {
  return (THEMES as readonly string[]).includes(value ?? "") ? (value as Theme) : DEFAULT_THEME;
}

/** The cookie that tells the server which theme to render. Not secret: just the name. */
export function themeCookie(theme: Theme, secure: boolean): string {
  return `${THEME_COOKIE}=${theme}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure ? "; Secure" : ""}`;
}
