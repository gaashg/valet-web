import type { NextConfig } from "next";

// The browser talks only to this app's origin. /api/* is forwarded to the
// Python server (design 4.2), so the API needs no CORS and the session header
// never leaves the origin in the browser.
const apiOrigin = process.env.API_ORIGIN ?? (process.env.VERCEL ? undefined : "http://127.0.0.1:8000");
if (!apiOrigin) {
  throw new Error("API_ORIGIN is not set. Set it in the Vercel project's environment variables.");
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
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          // Email links carry one-time tokens in the query string. Never send them on.
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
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
