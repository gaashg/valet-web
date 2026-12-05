// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { NextConfig } from "next";

// The browser talks only to this app's origin. /api/* is forwarded to the
// Python server (design 4.2), so the API needs no CORS and the session header
// never leaves the origin in the browser.
// An empty value, as a copied .env.example has it, counts as unset (CR-30).
const configured = process.env.API_ORIGIN?.trim() || undefined;
const apiOrigin = configured ?? (process.env.VERCEL ? undefined : "http://127.0.0.1:8000");
if (!apiOrigin) {
  throw new Error("API_ORIGIN is not set. On Vercel, set it in the project's environment variables.");
}
if (!URL.canParse(apiOrigin) || !/^https?:$/.test(new URL(apiOrigin).protocol)) {
  throw new Error(`API_ORIGIN is not an http(s) URL: ${apiOrigin}`);
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin.replace(/\/$/, "")}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        // Pages also get a Content-Security-Policy with a nonce, from src/proxy.ts.
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          // Email links carry one-time tokens in the query string. Never send them on.
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Browsers ignore it over plain HTTP, so local runs are unaffected.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
