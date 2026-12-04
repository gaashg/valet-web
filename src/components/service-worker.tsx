"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Registers public/sw.js, which keeps the app shell for offline use and shows push
// notifications. Production only, so development always sees fresh code; enabling
// push registers it on demand (lib/push.ts).
// A tap on a notification can reach a window the worker doesn't control yet; the
// worker then asks the page to open the path.
export function ServiceWorker() {
  const router = useRouter();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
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
