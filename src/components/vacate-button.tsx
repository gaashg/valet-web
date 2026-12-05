// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useState } from "react";

import { ConfirmSheet } from "@/components/confirm-sheet";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { useOnline } from "@/lib/online";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Booking = Schemas["MyBookingOut"];

/**
 * "פיניתי" with its confirmation (design 12.3): ends a running booking now.
 * `askFor` is a notification's link: each new one opens the confirmation at once.
 */
export function VacateButton({
  booking,
  onVacated,
  askFor = null,
  className,
}: {
  booking: Pick<Booking, "id" | "number">;
  onVacated: (booking: Booking) => void;
  askFor?: object | null;
  className?: string;
}) {
  const online = useOnline();
  const [asking, setAsking] = useState(false);
  const [askedFor, setAskedFor] = useState<object | null>(null);
  if (askFor && askFor !== askedFor) {
    setAskedFor(askFor);
    setAsking(true);
  }
  const [busy, setBusy] = useState(false);

  async function vacate() {
    setBusy(true);
    const answer = await run(
      api.POST("/api/bookings/{booking_id}/vacate", { params: { path: { booking_id: booking.id } } }),
    );
    setBusy(false);
    // A failure stays in the sheet, to read and try again (CR-22).
    if (!answer.ok) return messageFor(answer.code);
    setAsking(false);
    toast(he.vacate.done(booking.number));
    onVacated(answer.data);
  }

  return (
    <>
      <Button
        variant="surface"
        className={cn("px-[22px] text-[16px] font-bold", className)}
        disabled={!online}
        onClick={() => setAsking(true)}
      >
        {he.vacate.button}
      </Button>
      <ConfirmSheet
        question={asking ? he.vacate.confirm(booking.number) : null}
        confirmLabel={he.vacate.confirmButton}
        busy={busy}
        onConfirm={vacate}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
