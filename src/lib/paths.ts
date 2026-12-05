// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

/**
 * A path inside this app, from a value the server sent (a notification's link), or
 * "/" for anything else. "//x" and "/\x" start with a slash but the URL parser reads
 * them as another site, so the value is resolved and kept only when it stays on
 * this origin (CR-27).
 *
 * Any origin gives the same answer (a path either stays on it or names another
 * host), so screens needn't read window.location: the default is a placeholder.
 *
 * public/sw.js has its own copy (a worker can't import this); paths.test.ts runs the
 * same table against both.
 */
export function appPath(value: unknown, origin = "https://app.invalid"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  let url: URL;
  try {
    url = new URL(value, origin);
  } catch {
    return "/";
  }
  return url.origin === origin ? url.pathname + url.search + url.hash : "/";
}
