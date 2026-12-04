// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

/**
 * The page Content-Security-Policy (design 6.2, ASVS V3). src/proxy.ts sends
 * it with a fresh nonce on every page request, and Next.js puts the nonce on
 * its own scripts. The API has its own, stricter header (app/middleware.py).
 */

export type CspOptions = {
  nonce: string;
  /** `next dev` needs eval for React's debugging aids. Never in production. */
  dev: boolean;
  /** Over HTTPS only: on plain-HTTP localhost it would break every asset. */
  https: boolean;
};

export function buildCsp({ nonce, dev, https }: CspOptions): string {
  const directives: [string, ...string[]][] = [
    ["default-src", "'self'"],
    // 'strict-dynamic': scripts the nonced ones load may run; nothing else may.
    ["script-src", "'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(dev ? ["'unsafe-eval'"] : [])],
    // Components set style attributes, which a nonce can't cover. With a
    // nonce here, browsers would ignore 'unsafe-inline', so there is none.
    ["style-src", "'self'", "'unsafe-inline'"],
    // Floor plans come as signed links from Supabase Storage.
    ["img-src", "'self'", "blob:", "data:", "https://*.supabase.co"],
    ["font-src", "'self'"],
    // The browser talks only to this origin; /api is forwarded (design 4.2).
    ["connect-src", "'self'"],
    ["worker-src", "'self'"],
    ["manifest-src", "'self'"],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
    ["frame-ancestors", "'none'"],
  ];
  if (https) directives.push(["upgrade-insecure-requests"]);
  return directives.map((parts) => parts.join(" ")).join("; ");
}

/** 128 random bits, base64. */
export function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}
