import { WifiOffIcon } from "lucide-react";

import { he } from "@/strings/he";

// The fallback page the service worker shows when a page isn't cached.
export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <WifiOffIcon className="size-12" strokeWidth={2.4} aria-hidden />
      <h1 className="text-[28px] font-bold">{he.offline.pageTitle}</h1>
      <p className="text-[15px] text-muted-foreground">{he.offline.pageBody}</p>
    </main>
  );
}
