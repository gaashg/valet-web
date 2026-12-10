// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CalendarPlusIcon, CircleCheckIcon } from "lucide-react";
import { useState } from "react";

import { BookedPlans } from "@/components/booked-plan";
import { ContactButtons } from "@/components/contact-buttons";
import { Notice } from "@/components/notice";
import { SharePanel } from "@/components/share-sheet";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { createAttempts } from "@/lib/api/attempt";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { periodLabel, placeOf } from "@/lib/bookings";
import { downloadCalendar } from "@/lib/calendar";
import { useOnline } from "@/lib/online";
import { formatTime, localDate } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

type Booked = Schemas["BookOut"];
const noop = () => {};
// The API allows the undo for 30 seconds after booking; the button goes a little sooner.
const UNDO_MS = 25_000;
export type BookPlan = {
  start: string;
  end: string;
  /** The spots to book, best first. The server fills in others if one was just taken. */
  spots: { spot_id: string; number: string }[];
};

/**
 * Screen 7: confirm a booking in a bottom sheet, then show what was booked:
 * the owner's first name and contact buttons, and "2 of 3" when partial.
 */
export function BookSheet({
  plan,
  onClose,
  onBooked,
}: {
  plan: BookPlan | null;
  onClose: () => void;
  onBooked: () => void;
}) {
  return (
    <Sheet open={plan !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent>{plan && <BookFlow plan={plan} onClose={onClose} onBooked={onBooked} />}</SheetContent>
    </Sheet>
  );
}

function BookFlow({ plan, onClose, onBooked }: { plan: BookPlan; onClose: () => void; onBooked: () => void }) {
  const online = useOnline();
  const [forGuest, setForGuest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Booked | null>(null);
  const [sharing, setSharing] = useState(false);
  const [undoable, setUndoable] = useState(false);
  // A retry after a lost answer repeats the attempt, so it can't book a second spot (CR-4).
  const [keyFor] = useState(() => createAttempts());
  const now = useNow();
  const numbers = plan.spots.map((s) => s.number);

  async function book() {
    setBusy(true);
    setError(null);
    const answer = await run(
      api.POST("/api/bookings", {
        params: { header: { "idempotency-key": keyFor(plan) } },
        body: {
          start: plan.start,
          end: plan.end,
          quantity: plan.spots.length,
          spot_ids: plan.spots.map((s) => s.spot_id),
          for_guest: forGuest,
        },
      }),
    );
    setBusy(false);
    if (answer.ok) {
      setResult(answer.data);
      onBooked();
      if (answer.data.bookings.length > 0) {
        setUndoable(true);
        window.setTimeout(() => setUndoable(false), UNDO_MS);
      }
    } else {
      setError(
        answer.code === "SPOT_TAKEN"
          ? numbers.length === 1
            ? he.book.taken(numbers[0]!)
            : he.book.takenMany
          : messageFor(answer.code),
      );
      if (answer.code === "SPOT_TAKEN" || answer.code === "OUTSIDE_AVAILABILITY") onBooked();
    }
  }

  /**
   * "לבטל" right after booking (design 11.1.6, web CR-33 row 1). In the sheet, not in a
   * toast: the sheet stays open, and a toast outside it can't be reached by keyboard or
   * screen reader. The API lets the booker cancel for 30 seconds after booking, even a
   * booking that has begun; the owners who heard of it are told.
   */
  async function undo(bookings: Booked["bookings"]) {
    setBusy(true);
    setError(null);
    let failed: string | null = null;
    for (const booking of bookings) {
      const answer = await run(
        api.POST("/api/bookings/{booking_id}/cancel", { params: { path: { booking_id: booking.id } }, body: {} }),
      );
      if (!answer.ok && answer.code !== "BOOKING_CLOSED") failed ??= messageFor(answer.code);
    }
    setBusy(false);
    onBooked();
    if (failed) {
      setUndoable(false);
      return setError(failed);
    }
    toast(he.book.undone(bookings.length));
    onClose();
  }

  if (result && sharing) {
    return <SharePanel bookings={result.bookings} onDone={onClose} onChanged={noop} />;
  }

  if (result) {
    const guests = result.bookings.some((b) => b.for_guest);
    const partial = result.bookings.length < result.requested;
    return (
      <>
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <CircleCheckIcon className="size-6 text-foreground" strokeWidth={2.6} aria-hidden />
            {he.book.doneTitle}
          </SheetTitle>
          <SheetDescription>{periodLabel(result.start, result.end, now)}</SheetDescription>
        </SheetHeader>
        {partial && (
          <Notice>
            {(result.limited ? he.book.limited : he.book.partial)(result.bookings.length, result.requested)}
          </Notice>
        )}
        <ul className="flex flex-col gap-3">
          {result.bookings.map((booking) => {
            const sameDay = localDate(booking.end) === localDate(now);
            const until = sameDay ? formatTime(booking.end) : periodLabel(booking.start, booking.end, now);
            const place = placeOf(booking);
            return (
              <li key={booking.id} className="flex flex-col gap-2 rounded-small border-ink p-3">
                <p className="text-[17px] font-bold">{he.book.yoursUntil(booking.number, until)}</p>
                {place && <p className="text-[14px] text-muted-foreground">{place}</p>}
                <ContactButtons role={he.contact.owner} contacts={booking.owners} />
              </li>
            );
          })}
        </ul>
        {result.bookings.length > 0 && <BookedPlans bookingIds={result.bookings.map((b) => b.id)} />}
        {result.bookings.length > 0 && (
          <Button variant="surface" onClick={() => downloadCalendar(result.bookings, new Date())}>
            <CalendarPlusIcon className="size-5" strokeWidth={2.6} aria-hidden />
            {he.book.addToCalendar}
          </Button>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        <SheetFooter>
          {guests && (
            <Button size="lg" onClick={() => setSharing(true)}>
              {he.guests.share}
            </Button>
          )}
          <Button size="lg" variant={guests ? "surface" : "primary"} onClick={onClose}>
            {he.book.done}
          </Button>
          {undoable && (
            <Button variant="surface" needsNetwork disabled={busy} onClick={() => undo(result.bookings)}>
              {he.book.undo(result.bookings.length)}
            </Button>
          )}
        </SheetFooter>
      </>
    );
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{he.book.title}</SheetTitle>
        <SheetDescription>{periodLabel(plan.start, plan.end, now)}</SheetDescription>
      </SheetHeader>
      <p className="text-[17px] font-semibold">
        {numbers.length === 1 ? he.book.oneSpot(numbers[0]!) : he.book.spots(numbers.join(", "))}
      </p>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 text-[16px] font-semibold">
        <input
          type="checkbox"
          checked={forGuest}
          onChange={(e) => setForGuest(e.target.checked)}
          className="size-6 accent-secondary"
        />
        {he.book.forGuest}
      </label>
      {error && <Notice tone="error">{error}</Notice>}
      <SheetFooter>
        <Button size="lg" disabled={busy || !online} onClick={book}>
          {he.book.confirm}
        </Button>
        <Button variant="surface" disabled={busy} onClick={onClose}>
          {he.common.cancel}
        </Button>
      </SheetFooter>
    </>
  );
}
