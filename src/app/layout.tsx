// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Metadata, Viewport } from "next";
import { Frank_Ruhl_Libre, Fredoka, Noto_Sans_Hebrew, Rubik } from "next/font/google";
import { cookies } from "next/headers";

import { OfflineBanner } from "@/components/offline-banner";
import { StaleBanner } from "@/components/stale-banner";
import { ServiceWorker } from "@/components/service-worker";
import { Toaster } from "@/components/ui/toast";
import { parseTheme, THEME_COLORS, THEME_COOKIE } from "@/lib/theme";
import { ThemeProvider } from "@/lib/use-theme";
import { he } from "@/strings/he";

import "./globals.css";

// The themes' fonts (design 11.3), served from this app (next/font downloads them at
// build time). A font's files download only when a page uses it. The default theme's
// font is also preloaded; the others aren't, so they cost nothing to people who don't
// choose them.
const fredoka = Fredoka({ subsets: ["hebrew", "latin"], variable: "--font-fredoka", display: "swap" });
// "כרטיס חניון": headings and text.
const frankRuhl = Frank_Ruhl_Libre({
  subsets: ["hebrew", "latin"],
  variable: "--font-frank-ruhl",
  display: "swap",
  preload: false,
});
const notoHebrew = Noto_Sans_Hebrew({
  subsets: ["hebrew", "latin"],
  variable: "--font-noto-hebrew",
  display: "swap",
  preload: false,
});
// "שנות ה-70".
const rubik = Rubik({ subsets: ["hebrew", "latin"], variable: "--font-rubik", display: "swap", preload: false });
// "מדחן": Open Sans (narrow) and Cousine for the dial aren't added yet. Until they are,
// the theme falls back to Arial and Courier New (globals.css reads --font-open-sans
// and --font-cousine).
const fontVariables = [fredoka, frankRuhl, notoHebrew, rubik].map((font) => font.variable).join(" ");

// A screen's layout.tsx sets its name, shown as "<screen> · <app>" (CR-24).
export const metadata: Metadata = {
  title: { default: he.appName, template: he.titleTemplate },
  description: he.welcome.tagline,
  applicationName: he.appName,
  appleWebApp: { capable: true, title: he.appName, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

async function cookieTheme() {
  return parseTheme((await cookies()).get(THEME_COOKIE)?.value);
}

export async function generateViewport(): Promise<Viewport> {
  return {
    themeColor: THEME_COLORS[await cookieTheme()],
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = await cookieTheme();
  return (
    <html lang="he" dir="rtl" data-theme={theme} className={fontVariables}>
      <body>
        <ThemeProvider theme={theme}>
          <OfflineBanner />
          <StaleBanner />
          {children}
          <Toaster />
          <ServiceWorker />
        </ThemeProvider>
      </body>
    </html>
  );
}
