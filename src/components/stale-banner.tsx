// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { RefreshCwIcon } from "lucide-react";
import { useSyncExternalStore } from "react";

import { useOnline } from "@/lib/online";
import { anyStale, retryStale, subscribeStale } from "@/lib/stale";
import { he } from "@/strings/he";

// CR-7: a screen whose reload failed keeps its data, and this says it may be old.
// Offline, the offline banner says more, so this one waits.
export function StaleBanner() {
  const online = useOnline();
  const stale = useSyncExternalStore(subscribeStale, anyStale, () => false);
  if (!online || !stale) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center justify-center gap-3 border-b-[3px] border-ink bg-chip px-4 py-2 text-[15px] font-semibold text-foreground"
    >
      <span>{he.stale.banner}</span>
      <button
        type="button"
        onClick={retryStale}
        className="inline-flex min-h-12 items-center gap-1.5 underline underline-offset-4"
      >
        <RefreshCwIcon className="size-4" strokeWidth={2.6} aria-hidden />
        {he.common.retry}
      </button>
    </div>
  );
}
