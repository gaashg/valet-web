// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

import { api, run, type ApiResult } from "@/lib/api/client";
import { DEFAULT_THEME, parseTheme, THEME_COLORS, themeCookie, type Theme } from "@/lib/theme";

// The theme on this page is <html data-theme>. The server sets it from the cookie;
// applyTheme() changes it here and tells the components that draw per theme.

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function current(): Theme {
  return parseTheme(document.documentElement.dataset.theme);
}

/** Show this theme now, and remember it on this device. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  document.cookie = themeCookie(theme, window.location.protocol === "https:");
  if (root.dataset.theme === theme) return;
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
  for (const listener of listeners) listener();
}

/** Save the choice in the profile, then show it. Nothing changes if saving fails. */
export async function chooseTheme(theme: Theme): Promise<ApiResult<unknown>> {
  const answer = await run(api.PUT("/api/me/theme", { body: { theme } }));
  if (answer.ok) applyTheme(theme);
  return answer;
}

/** The theme the server rendered, for the first render before hydration. */
export const ServerTheme = createContext<Theme>(DEFAULT_THEME);

export function ThemeProvider({ theme, children }: { theme: Theme; children: React.ReactNode }) {
  return <ServerTheme.Provider value={theme}>{children}</ServerTheme.Provider>;
}

/** The theme on screen. Components that draw differently per theme use it. */
export function useTheme(): Theme {
  const server = useContext(ServerTheme);
  return useSyncExternalStore(subscribe, current, () => server);
}
