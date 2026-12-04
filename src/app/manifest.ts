import type { MetadataRoute } from "next";

import { he } from "@/strings/he";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: he.appName,
    short_name: he.appName,
    description: he.welcome.tagline,
    lang: "he",
    dir: "rtl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#BFE0FF",
    theme_color: "#BFE0FF",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
