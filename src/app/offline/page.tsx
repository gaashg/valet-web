// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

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
