// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

/**
 * Tells every screen that shows /api/me to read it again (CR-8). Kept apart from
 * me.ts so the API client can call it without an import cycle.
 *
 * Who calls it: the API client, on an answer that means the person's access changed
 * (suspended, left, no longer an admin), and the app coming back to the screen.
 */

// Several calls failing together ask once.
const COALESCE_MS = 2000;

const listeners = new Set<() => void>();
let epoch = 0;
let lastAsked = Number.NEGATIVE_INFINITY;

/** How many reloads were asked for so far. useMe() keys its answer on it. */
export function meEpoch(): number {
  return epoch;
}

export function reloadMe(nowMs: number = Date.now()): void {
  if (nowMs - lastAsked < COALESCE_MS) return;
  lastAsked = nowMs;
  epoch += 1;
  for (const listener of listeners) listener();
}

export function subscribeMeReload(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * 403 codes after which /api/me may have changed: suspended, left, no longer an
 * admin, or a new privacy policy to agree to (CONSENT_REQUIRED, open issue 29: the
 * fresh /api/me sends the person to /consent). MFA_REQUIRED: made an admin during a
 * one-step session; the fresh /api/me sends them to the code (open issue 16). MFA_STALE:
 * an admin's code is over 2 hours old; the fresh /api/me says so, and the admin screens
 * ask for a new one (open issue 21). A FORBIDDEN can also be a plain
 * refusal; reading /api/me again costs one small request, and an unchanged answer
 * changes nothing on screen.
 */
const ACCESS_CHANGED = new Set(["NOT_ACTIVE_MEMBER", "NO_BUILDING", "FORBIDDEN", "CONSENT_REQUIRED", "MFA_REQUIRED", "MFA_STALE"]);

export function isAccessChange(code: unknown): boolean {
  return typeof code === "string" && ACCESS_CHANGED.has(code);
}
