// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.
import { cn } from "@/lib/utils";

// The "כרטיס חניון" theme's paper cuts (design 11.3, docs/mockups/home-ticket.html).
// They show only in that theme, through CSS, so they cost nothing elsewhere. The
// parent must be position: relative and must not clip.

const notch = "pointer-events-none absolute hidden rounded-full bg-background ticket:block";

/** Two round cuts in the middle of the sides, as on a ticket stub. */
export function TicketNotches({ size = "sm" }: { size?: "sm" | "md" }) {
  const shape = size === "md" ? "size-5 -start-2.5 top-1/2 -translate-y-1/2" : "size-[18px] -start-[9px] top-1/2 -translate-y-1/2";
  return (
    <>
      <span aria-hidden className={cn(notch, shape)} />
      <span aria-hidden className={cn(notch, shape, "start-auto", size === "md" ? "-end-2.5" : "-end-[9px]")} />
    </>
  );
}

/** A dotted tear line across the card, with a cut at each end. The card's padding is 16px. */
export function Perforation({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("relative mx-3.5 hidden border-t-[3px] border-dotted border-ink ticket:block", className)}>
      <span className={cn(notch, "-top-[11.5px] -start-6 size-5")} />
      <span className={cn(notch, "-top-[11.5px] -end-6 size-5")} />
    </div>
  );
}
