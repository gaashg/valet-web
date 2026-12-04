// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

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
