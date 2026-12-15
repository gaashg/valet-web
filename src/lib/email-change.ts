// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

/** The committee's one-time link, /email-change#<token>, and the old address's "not me"
 * link, /not-me#<token>: 43 URL-safe characters. */
const LINK_TOKEN = /^[A-Za-z0-9_-]{20,100}$/;

/** The token in the link's fragment, or null when it isn't one. */
export function emailLinkToken(hash: string): string | null {
  let token: string;
  try {
    token = decodeURIComponent(hash.replace(/^#/, "")).trim();
  } catch {
    return null;
  }
  return LINK_TOKEN.test(token) ? token : null;
}
