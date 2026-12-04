"use client";

import { WifiOffIcon } from "lucide-react";

import { useOnline } from "@/lib/online";
import { he } from "@/strings/he";

// Design 11.5: with no network the shell still opens, and a banner says so.
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b-[3px] border-ink bg-urgent px-4 py-2 text-[15px] font-semibold text-urgent-foreground"
    >
      <WifiOffIcon className="size-5" strokeWidth={2.6} aria-hidden />
      <span>{he.offline.banner}.</span>
      <span className="font-medium">{he.offline.detail}</span>
    </div>
  );
}
