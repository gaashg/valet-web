import type { Metadata, Viewport } from "next";
import { Fredoka } from "next/font/google";
import { cookies } from "next/headers";

import { OfflineBanner } from "@/components/offline-banner";
import { ServiceWorker } from "@/components/service-worker";
import { Toaster } from "@/components/ui/toast";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";
import { he } from "@/strings/he";

import "./globals.css";

// The toy theme's font (design 11.3). Other themes bring their own fonts in
// phase 5; load only the chosen theme's font then.
const fredoka = Fredoka({
  subsets: ["hebrew", "latin"],
  variable: "--font-fredoka",
  display: "swap",
});

export const metadata: Metadata = {
  title: he.appName,
  description: he.welcome.tagline,
  applicationName: he.appName,
  appleWebApp: { capable: true, title: he.appName, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#BFE0FF",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="he" dir="rtl" data-theme={theme} className={fredoka.variable}>
      <body>
        <OfflineBanner />
        {children}
        <Toaster />
        <ServiceWorker />
      </body>
    </html>
  );
}
