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

import { ChoiceChip } from "@/components/choice-chip";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { extendChoices } from "@/lib/bookings";
import { useOnline } from "@/lib/online";
import { addDays, formatTime, isLocalTime, localDate, toDate, zonedInstant } from "@/lib/time";
import { he } from "@/strings/he";

type Booking = Schemas["MyBookingOut"];

/**
 * "להאריך" (design 7.7): a later end, up to the time the server says the spot
 * stays published and free (`extend_until`).
 */
export function ExtendSheet({
  booking,
  onClose,
  onExtended,
}: {
  booking: Booking | null;
  onClose: () => void;
  onExtended: (booking: Booking) => void;
}) {
  return (
    <Sheet open={booking !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        {booking?.extend_until && (
          <ExtendForm booking={booking} limit={booking.extend_until} onClose={onClose} onExtended={onExtended} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function ExtendForm({
  booking,
  limit,
  onClose,
  onExtended,
}: {
  booking: Booking;
  limit: string;
  onClose: () => void;
  onExtended: (booking: Booking) => void;
}) {
  const online = useOnline();
  const choices = extendChoices(booking.end, limit);
  const [choice, setChoice] = useState<number | "custom">(0);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function newEnd(): Date | null {
    if (choice !== "custom") return choices[choice] ?? null;
    if (!isLocalTime(custom)) return null;
    const day = localDate(booking.end);
    const end = zonedInstant(day, custom);
    return end > toDate(booking.end) ? end : zonedInstant(addDays(day, 1), custom);
  }

  async function extend() {
    const end = newEnd();
    if (!end) return setError(he.common.required);
    setBusy(true);
    setError(null);
    const answer = await run(
      api.POST("/api/bookings/{booking_id}/extend", {
        params: { path: { booking_id: booking.id } },
        body: { end: end.toISOString() },
      }),
    );
    setBusy(false);
    if (!answer.ok) return setError(messageFor(answer.code));
    toast(he.history.extended(formatTime(answer.data.end)));
    onExtended(answer.data);
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{he.history.extendTitle(booking.number)}</SheetTitle>
        <SheetDescription>{he.history.extendLimit(formatTime(limit))}</SheetDescription>
      </SheetHeader>
      <div className="flex flex-wrap gap-2" role="group" aria-label={he.history.extendTitle(booking.number)}>
        {choices.map((end, index) => (
          <ChoiceChip key={end.toISOString()} selected={choice === index} onToggle={() => setChoice(index)}>
            {he.history.extendTo(formatTime(end))}
          </ChoiceChip>
        ))}
        <ChoiceChip selected={choice === "custom"} onToggle={() => setChoice("custom")}>
          {he.history.newEnd}
        </ChoiceChip>
      </div>
      {choice === "custom" && (
        <Field
          label={he.history.newEnd}
          type="time"
          step={600}
          required
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <SheetFooter>
        <Button size="lg" disabled={busy || !online} onClick={extend}>
          {he.history.extendButton}
        </Button>
        <Button variant="surface" disabled={busy} onClick={onClose}>
          {he.common.cancel}
        </Button>
      </SheetFooter>
    </>
  );
}
