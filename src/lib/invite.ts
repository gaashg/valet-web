// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// The invite token from /invite#<token> is kept in the browser across the
// email confirmation round trip, so step 2 of signup can be skipped.
// If the confirmation link opens in another browser, the token is not
// there; the resident opens the invite link again.
const KEY = "valet.invite";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // invites are valid for a week

type Stored = { token: string; savedAt: number };

export function saveInviteToken(token: string, now: number = Date.now()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ token, savedAt: now } satisfies Stored));
  } catch {
    // Storage blocked: the resident reopens the link after confirming.
  }
}

export function getInviteToken(now: number = Date.now()): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Stored>;
    if (typeof value.token !== "string" || typeof value.savedAt !== "number") return null;
    if (now - value.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return value.token;
  } catch {
    return null;
  }
}

export function clearInviteToken(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

/** An invite token, as the server makes it: secrets.token_urlsafe(16), 22 characters. */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/;

/**
 * The token from a URL fragment such as "#<token>". Empty, missing, or not shaped
 * like a token (a link cut short by a mail app, a broken "%" sequence) gives null,
 * never an exception (CR-28).
 */
export function tokenFromHash(hash: string): string | null {
  let token: string;
  try {
    token = decodeURIComponent(hash.replace(/^#/, "")).trim();
  } catch {
    return null;
  }
  return TOKEN_PATTERN.test(token) ? token : null;
}
