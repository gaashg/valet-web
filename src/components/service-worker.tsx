// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { SW_OPTIONS, SW_URL } from "@/lib/sw";

// Registers public/sw.js (at lib/sw.ts's URL), which keeps the app shell for offline use and shows push
// notifications. Production only, so development always sees fresh code; enabling
// push registers it on demand (lib/push.ts).
// A tap on a notification can reach a window the worker doesn't control yet; the
// worker then asks the page to open the path.
export function ServiceWorker() {
  const router = useRouter();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register(SW_URL, SW_OPTIONS).catch(() => {
        // An unregistered worker only means no offline shell. Nothing to report.
      });
    }
    const onMessage = (event: MessageEvent) => {
      const url: unknown = event.data?.url;
      if (event.data?.type === "open" && typeof url === "string" && url.startsWith("/") && !url.startsWith("//")) {
        router.push(url);
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);

  return null;
}
