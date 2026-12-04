// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { CloudAlertIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { messageFor } from "@/lib/api/messages";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

/** A grey placeholder block while data loads (design 12.4). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-card bg-surface/60", className)} />;
}

/** The loading state of a whole screen. */
export function ScreenSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-5" aria-busy="true">
      <span className="sr-only">{he.common.loading}</span>
      <Skeleton className="h-36" />
      <Skeleton className="h-16" />
      <Skeleton className="h-24" />
    </div>
  );
}

/** An error with one action: "לנסות שוב" (design 12.4). */
export function ErrorState({ code, onRetry }: { code: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 p-8 text-center">
      <CloudAlertIcon className="size-12" strokeWidth={2.4} aria-hidden />
      <p className="text-[15px] font-semibold">{messageFor(code)}</p>
      <Button variant="surface" onClick={onRetry}>
        {he.common.retry}
      </Button>
    </div>
  );
}
