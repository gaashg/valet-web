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
