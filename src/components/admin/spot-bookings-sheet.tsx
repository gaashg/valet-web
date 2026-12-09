// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ChipRadioGroup } from "@/components/choice-chip";
import { Notice } from "@/components/notice";
import { ReasonForm, type Reason } from "@/components/reason-sheet";
import { useManage } from "@/components/manage-shell";
import { ErrorState, Skeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { dayLabel, periodLabel } from "@/lib/bookings";
import { limitsOf } from "@/lib/limits";
import { addDays, localDate, type LocalDate } from "@/lib/time";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

type Spot = Schemas["AdminSpotOut"];
type Booking = Schemas["AdminBookingOut"];

const t = he.admin.spots;

/** A view that replaces another inside the sheet takes the focus to its title. */
function useFocusOnMount(on: boolean) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (on) ref.current?.focus();
  }, [on]);
  return ref;
}

/**
 * Open issue 22 (design 7.2 item 5, screen 17): one spot's bookings on one day,
 * to cancel one that hasn't started. One day at a time, and each look is in the
 * audit log (design review DR-13). No names: the server sends none.
 */
export function SpotBookingsSheet({ spot }: { spot: Spot }) {
  const { me } = useManage();
  const now = useNow();
  const today = localDate(now);
  const { max_days_ahead } = limitsOf(me);
  const days = Array.from({ length: max_days_ahead + 1 }, (_, i) => addDays(today, i));
  const [day, setDay] = useState<LocalDate>(today);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  // Set at the first swap: from then on, the list's title takes the focus when it's back.
  const [swapped, setSwapped] = useState(false);
  const title = useFocusOnMount(swapped && cancelling === null);

  return (
    <SheetContent>
      {cancelling ? (
        <CancelView booking={cancelling} now={now} onDone={() => setCancelling(null)} />
      ) : (
        <>
          <SheetHeader>
            <SheetTitle ref={title} tabIndex={-1}>
              {t.bookingsTitle(spot.number)}
            </SheetTitle>
            <SheetDescription>{t.bookingsHint}</SheetDescription>
          </SheetHeader>
          <ChipRadioGroup
            label={t.bookingsDay}
            options={days.map((value) => ({ value, label: dayLabel(value, today) }))}
            value={day}
            onChange={setDay}
          />
          {/* A new list for each day, so one day's answer never shows under another. */}
          <DayList
            key={day}
            spot={spot}
            day={day}
            now={now}
            onCancel={(booking) => {
              setSwapped(true);
              setCancelling(booking);
            }}
          />
        </>
      )}
    </SheetContent>
  );
}

function DayList({
  spot,
  day,
  now,
  onCancel,
}: {
  spot: Spot;
  day: LocalDate;
  now: Date;
  onCancel: (booking: Booking) => void;
}) {
  const load = useCallback(
    () => run(api.GET("/api/admin/bookings", { params: { query: { spot: spot.id, date: day } } })),
    [spot.id, day],
  );
  const { state, reload } = useLoad(load, { refresh: "off" });

  if (state.status === "loading") return <Skeleton className="h-24" />;
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  const { bookings } = state.data;
  if (bookings.length === 0) return <p className="text-[15px] text-muted-foreground">{t.bookingsEmpty}</p>;
  return (
    <ul className="flex flex-col gap-2.5" aria-label={t.bookingsTitle(spot.number)}>
      {bookings.map((booking) => {
        const when = periodLabel(booking.start, booking.end, now);
        const started = new Date(booking.start) <= now;
        return (
          <li
            key={booking.id}
            className="flex min-h-12 items-center gap-3 rounded-card border-2 border-ink bg-surface px-3.5 py-2.5"
          >
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[16px] font-semibold">{when}</span>
              <span className="text-[13px] text-muted-foreground">
                {[he.history.status[booking.status], booking.for_guest && he.history.guest]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            {started ? (
              <span className="text-[13px]">{t.started}</span>
            ) : (
              <Button variant="surface" className="flat:border-2" onClick={() => onCancel(booking)} needsNetwork>
                {t.cancel}
                <span className="sr-only">, {when}</span>
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function CancelView({ booking, now, onDone }: { booking: Booking; now: Date; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const when = periodLabel(booking.start, booking.end, now);
  const title = useFocusOnMount(true);

  async function cancel(reason: Reason) {
    setBusy(true);
    setError(null);
    const answer = await run(
      api.POST("/api/admin/bookings/{booking_id}/cancel", {
        params: { path: { booking_id: booking.id } },
        body: { reason },
      }),
    );
    setBusy(false);
    if (!answer.ok) return setError(messageFor(answer.code));
    toast(t.cancelled);
    onDone();
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle ref={title} tabIndex={-1}>
          {t.cancelTitle(when)}
        </SheetTitle>
        <SheetDescription>{t.cancelHint}</SheetDescription>
      </SheetHeader>
      {error && <Notice tone="error">{error}</Notice>}
      <ReasonForm title={t.cancelTitle(when)} busy={busy} onChoose={cancel} onCancel={onDone} labels={t.reasons} />
    </>
  );
}
