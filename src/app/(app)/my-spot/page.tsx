// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { SquareParkingIcon, UploadIcon } from "lucide-react";
import { useState } from "react";

import { ConfirmSheet } from "@/components/confirm-sheet";
import { ContactButtons } from "@/components/contact-buttons";
import { DayTimeline, HourScale } from "@/components/day-timeline";
import { EmptyState } from "@/components/empty-state";
import { Notice } from "@/components/notice";
import { PublishSheet } from "@/components/publish-sheet";
import { ReasonSheet, type Reason } from "@/components/reason-sheet";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { dayLabel, isOpen, periodLabel, placeOf } from "@/lib/bookings";
import { useOnline } from "@/lib/online";
import { loadOwnerData } from "@/lib/owner";
import { addDays, localDate, toDate } from "@/lib/time";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Spot = Schemas["SpotAvailabilityOut"];
type SpotBooking = Schemas["SpotBookingOut"];
type Rule = Schemas["RuleOut"];
type FreeTime = { spotId: string; start: string; end: string };

const WEEK_DAYS = 7;

// My spot (design 7.5, screen 9): the coming week, the bookings on the spot
// with the booker's contact buttons, the free times and the recurring rules.
export default function MySpotPage() {
  const now = useNow();
  const { state, reload } = useLoad(loadOwnerData);
  const [publishFor, setPublishFor] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<SpotBooking | null>(null);
  const [withdrawing, setWithdrawing] = useState<{ freeTime: FreeTime; needsReason: boolean } | null>(null);
  const [deleting, setDeleting] = useState<Rule | null>(null);
  const [busy, setBusy] = useState(false);

  // One h1 for the screen, hidden as in the design; each spot is an h2 (CR-24).
  const title = <h1 className="sr-only">{he.nav.mySpot}</h1>;
  if (state.status === "loading")
    return (
      <>
        {title}
        <ScreenSkeleton />
      </>
    );
  if (state.status === "error")
    return (
      <>
        {title}
        <ErrorState code={state.code} onRetry={reload} />
      </>
    );
  const { availability, bookings } = state.data;
  if (availability.spots.length === 0)
    return (
      <>
        {title}
        <EmptyState Icon={SquareParkingIcon} body={he.mySpot.noSpot} />
      </>
    );

  async function cancelBooking(booking: SpotBooking, reason: Reason) {
    setBusy(true);
    const answer = await run(
      api.POST("/api/bookings/{booking_id}/cancel", {
        params: { path: { booking_id: booking.id } },
        body: { reason },
      }),
    );
    setBusy(false);
    setCancelling(null);
    if (answer.ok) toast(he.mySpot.bookingCancelled);
    else toast(messageFor(answer.code), { tone: "error" });
    reload();
  }

  async function withdraw(freeTime: FreeTime, reason: Reason | null) {
    setBusy(true);
    const answer = await run(
      api.DELETE("/api/availability", {
        params: { query: { spot_id: freeTime.spotId, start: freeTime.start, end: freeTime.end, reason } },
      }),
    );
    setBusy(false);
    if (!answer.ok && answer.code === "HAS_BOOKINGS") {
      setWithdrawing({ freeTime, needsReason: true });
      return;
    }
    if (!answer.ok && reason === null) {
      // From the confirm sheet, which shows it (CR-22).
      reload();
      return messageFor(answer.code);
    }
    setWithdrawing(null);
    if (answer.ok) {
      const cancelled = answer.data.cancelled_bookings;
      toast(cancelled > 0 ? `${he.mySpot.withdrawn} ${he.mySpot.cancelledCount(cancelled)}` : he.mySpot.withdrawn);
    } else {
      toast(messageFor(answer.code), { tone: "error" });
    }
    reload();
  }

  async function deleteRule(rule: Rule) {
    setBusy(true);
    const answer = await run(
      api.DELETE("/api/availability/rules/{rule_id}", { params: { path: { rule_id: rule.id } } }),
    );
    setBusy(false);
    reload();
    if (!answer.ok) return messageFor(answer.code); // the sheet shows it (CR-22)
    setDeleting(null);
    toast(he.mySpot.ruleDeleted);
  }

  return (
    <>
      {title}
      {availability.spots.map((spot) => (
        <SpotSection
          key={spot.spot_id}
          spot={spot}
          bookings={bookings.filter((b) => b.spot_id === spot.spot_id)}
          now={now}
          onPublish={() => setPublishFor(spot.spot_id)}
          onCancel={setCancelling}
          onWithdraw={(freeTime) => setWithdrawing({ freeTime, needsReason: false })}
          onDeleteRule={setDeleting}
        />
      ))}

      <PublishSheet
        open={publishFor !== null}
        spotId={publishFor}
        onOpenChange={(open) => !open && setPublishFor(null)}
        onPublished={reload}
      />
      <ReasonSheet
        open={cancelling !== null}
        title={cancelling ? he.mySpot.reasonTitle(cancelling.number) : ""}
        hint={he.mySpot.reasonHint}
        busy={busy}
        onChoose={(reason) => cancelling && cancelBooking(cancelling, reason)}
        onCancel={() => setCancelling(null)}
      />
      <ConfirmSheet
        question={
          withdrawing && !withdrawing.needsReason
            ? he.mySpot.confirmWithdraw(periodLabel(withdrawing.freeTime.start, withdrawing.freeTime.end, now))
            : null
        }
        confirmLabel={he.mySpot.withdraw}
        busy={busy}
        onConfirm={() => withdrawing && withdraw(withdrawing.freeTime, null)}
        onCancel={() => setWithdrawing(null)}
      />
      <ReasonSheet
        open={withdrawing?.needsReason ?? false}
        title={he.mySpot.withdrawReasonTitle}
        hint={he.mySpot.withdrawReasonHint}
        busy={busy}
        onChoose={(reason) => withdrawing && withdraw(withdrawing.freeTime, reason)}
        onCancel={() => setWithdrawing(null)}
      />
      <ConfirmSheet
        question={deleting ? he.mySpot.confirmDeleteRule : null}
        confirmLabel={he.mySpot.deleteRule}
        busy={busy}
        onConfirm={() => deleting && deleteRule(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

function SpotSection({
  spot,
  bookings,
  now,
  onPublish,
  onCancel,
  onWithdraw,
  onDeleteRule,
}: {
  spot: Spot;
  bookings: SpotBooking[];
  now: Date;
  onPublish: () => void;
  onCancel: (booking: SpotBooking) => void;
  onWithdraw: (freeTime: FreeTime) => void;
  onDeleteRule: (rule: Rule) => void;
}) {
  const online = useOnline();
  const today = localDate(now);
  const open = bookings.filter((b) => isOpen(b.status));
  const past = bookings.filter((b) => !isOpen(b.status)).reverse();
  const place = placeOf(spot);

  return (
    <section className="flex flex-col gap-3.5" aria-label={he.spot(spot.number)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[26px] leading-tight font-bold">{he.spot(spot.number)}</h2>
        {place && <span className="text-[14px] text-muted-foreground">{place}</span>}
      </div>
      {!spot.is_active && <Notice>{he.mySpot.inactive}</Notice>}

      {spot.is_active && (
        <Button variant="free" size="lg" className="gap-2.5" disabled={!online} onClick={onPublish}>
          <UploadIcon className="size-[22px]" strokeWidth={2.6} aria-hidden />
          {he.mySpot.publish}
        </Button>
      )}

      <Card title={he.mySpot.week}>
        <div className="flex flex-col gap-2">
          {Array.from({ length: WEEK_DAYS }, (_, i) => addDays(today, i)).map((date) => (
            <div key={date} className="grid grid-cols-[5.5rem_1fr] items-center gap-2">
              <span className="text-[13px] font-semibold">{dayLabel(date, today)}</span>
              <DayTimeline date={date} free={spot.windows} booked={open} label={dayLabel(date, today)} scale={false} />
            </div>
          ))}
          <HourScale className="ms-[6rem]" />
          <div className="flex gap-4 text-[13px]">
            <Legend className="bg-free">{he.mySpot.legendFree}</Legend>
            <Legend className="bg-primary">{he.mySpot.legendBooked}</Legend>
          </div>
        </div>
      </Card>

      <Card title={he.mySpot.bookings}>
        {open.length === 0 ? (
          <p className="text-[15px] text-muted-foreground">{he.mySpot.noBookings}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {open.map((booking) => (
              <li key={booking.id} className="flex flex-col gap-2 border-t-2 border-dashed border-road pt-3 first:border-0 first:pt-0">
                <p className="text-[16px] font-semibold">
                  {periodLabel(booking.start, booking.end, now)}
                  {booking.for_guest && <span className="text-muted-foreground"> · {he.history.guest}</span>}
                </p>
                {booking.booker ? (
                  <ContactButtons role={he.contact.booker} contacts={[booking.booker]} />
                ) : (
                  <p className="text-[14px] text-muted-foreground">{he.mySpot.goneBooker}</p>
                )}
                {toDate(booking.start) > now && (
                  <Button variant="surface" disabled={!online} onClick={() => onCancel(booking)}>
                    {he.mySpot.cancelBooking}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={he.mySpot.windows}>
        {spot.windows.length === 0 ? (
          <p className="text-[15px] text-muted-foreground">{he.mySpot.noWindows}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {spot.windows.map((freeTime) => (
              <li key={freeTime.start} className="flex items-center justify-between gap-3">
                <span className="text-[15px]">{periodLabel(freeTime.start, freeTime.end, now)}</span>
                <Button
                  variant="link"
                  className="h-12 px-2"
                  disabled={!online}
                  onClick={() => onWithdraw({ spotId: spot.spot_id, start: freeTime.start, end: freeTime.end })}
                >
                  {he.mySpot.withdraw}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={he.mySpot.rules}>
        {spot.rules.length === 0 ? (
          <p className="text-[15px] text-muted-foreground">{he.mySpot.noRules}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {spot.rules.map((rule) => (
              <li key={rule.id} className="flex items-center justify-between gap-3">
                <span className="flex flex-col">
                  <span className="text-[15px] font-semibold">{ruleDays(rule)}</span>
                  <span className="text-[14px] text-muted-foreground">
                    {[`${rule.start_time.slice(0, 5)}–${rule.end_time.slice(0, 5)}`, rule.valid_until && he.mySpot.ruleUntil(shortDate(rule.valid_until))]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <Button variant="link" className="h-12 px-2" disabled={!online} onClick={() => onDeleteRule(rule)}>
                  {he.mySpot.deleteRule}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {past.length > 0 && (
        <details className="rounded-card border-ink bg-chip px-4 py-3 shadow-hard-md">
          <summary className="flex min-h-12 cursor-pointer items-center text-[17px] font-bold">{he.mySpot.history}</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {past.map((booking) => (
              <li key={booking.id} className="flex flex-col text-[14px]">
                <span className="font-semibold">{periodLabel(booking.start, booking.end, now)}</span>
                <span className="text-muted-foreground">
                  {booking.status === "cancelled" && booking.cancel_reason && booking.cancel_reason in he.history.cancelReason
                    ? he.history.cancelReason[booking.cancel_reason as keyof typeof he.history.cancelReason]
                    : he.history.status[booking.status]}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-card border-ink bg-surface px-4 py-3.5 shadow-hard-md" aria-label={title}>
      <h3 className="text-[17px] font-bold">{title}</h3>
      {children}
    </section>
  );
}

function Legend({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn("size-3.5 rounded-[4px] border-2 border-ink", className)} />
      {children}
    </span>
  );
}

/** "א׳, ג׳, ה׳": the rule's days, Sunday first. */
function ruleDays(rule: Rule): string {
  return [...rule.weekdays]
    .sort((a, b) => (a % 7) - (b % 7))
    .map((day) => he.time.weekdays[day])
    .join(", ");
}

/** "31.12.2026" */
function shortDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${Number(day)}.${Number(month)}.${year}`;
}
