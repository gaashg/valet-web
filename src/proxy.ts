// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { type NextRequest, NextResponse } from "next/server";

import { buildCsp, newNonce } from "@/lib/csp";

/**
 * A fresh CSP nonce for every page. Next.js reads it from the request's
 * Content-Security-Policy header while rendering, and adds it to its scripts.
 * Every page renders per request (the root layout reads the theme cookie), so
 * every page gets one.
 */
export function proxy(request: NextRequest) {
  const csp = buildCsp({
    nonce: newNonce(),
    dev: process.env.NODE_ENV === "development",
    https: request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
  });
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: not /api (the server sends its own headers), build assets,
      // the service worker (its own CSP in next.config.ts) or public files.
      source: "/((?!api/|_next/static|_next/image|sw\.js|manifest\.webmanifest|icon|apple-icon|favicon\.ico|icons/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
