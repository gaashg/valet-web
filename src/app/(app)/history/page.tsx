// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { HistoryIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ConfirmSheet } from "@/components/confirm-sheet";
import { ContactButtons } from "@/components/contact-buttons";
import { EmptyState } from "@/components/empty-state";
import { ExtendSheet } from "@/components/extend-sheet";
import { Notice } from "@/components/notice";
import { ShareSheet } from "@/components/share-sheet";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { VacateButton } from "@/components/vacate-button";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { groupByPhase, isOpen, periodLabel, placeOf, type Phase } from "@/lib/bookings";
import { shareGroup } from "@/lib/guests";
import { bookingLinkFromSearch } from "@/lib/occupied";
import { useOnline } from "@/lib/online";
import { formatTime } from "@/lib/time";
import { useLink } from "@/lib/use-link";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Booking = Schemas["MyBookingOut"];

const loadBookings = () => run(api.GET("/api/bookings"));

// My bookings: running, upcoming and the last 30 days, with the actions each allows.
// A notification's button opens it with ?booking=<id>&do=vacate|extend|contact|remind.
export default function HistoryPage() {
  const now = useNow();
  const online = useOnline();
  const { state, reload } = useLoad(loadBookings);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [extending, setExtending] = useState<Booking | null>(null);
  // The bookings of one link, fixed when the sheet opens: a reload must not regroup them.
  const [sharing, setSharing] = useState<Booking[] | null>(null);
  const [busy, setBusy] = useState(false);
  // A new link opens its sheet again, even on this screen (CR-19).
  const [link, setLink] = useLink(bookingLinkFromSearch);
  const ready = state.status === "ready";

  useEffect(() => {
    if (ready && link) document.getElementById(`booking-${link.booking}`)?.scrollIntoView({ block: "center" });
  }, [ready, link]);

  if (state.status === "loading") return <ScreenSkeleton />;
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;

  const groups = groupByPhase(state.data.bookings, now);
  const sections: Phase[] = ["running", "upcoming", "past"];
  const linked = link ? state.data.bookings.find((b) => b.id === link.booking && isOpen(b.status)) : undefined;
  const sheetBooking =
    extending ?? (link?.action === "extend" && linked?.extend_until && online ? linked : null);
  // The guest reminder's button opens the reminder, ready to send (design 7.10 item 15).
  const reminding = !sharing && link?.action === "remind" && linked?.for_guest && online ? linked : null;
  const shared = sharing ?? (reminding ? shareGroup(reminding, state.data.bookings) : null);

  async function cancel(booking: Booking) {
    setBusy(true);
    const answer = await run(
      api.POST("/api/bookings/{booking_id}/cancel", {
        params: { path: { booking_id: booking.id } },
        body: { reason: null },
      }),
    );
    setBusy(false);
    reload();
    if (!answer.ok) return messageFor(answer.code); // the sheet shows it (CR-22)
    setCancelling(null);
    toast(he.history.cancelled);
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[24px] leading-tight font-bold">{he.history.title}</h1>
        {/* The way back to one's own building requests (screen 24). */}
        <Button asChild variant="link">
          <Link href="/requests">{he.requests.title}</Link>
        </Button>
      </div>

      {link && !linked && <Notice tone="error">{messageFor("BOOKING_CLOSED")}</Notice>}

      {state.data.bookings.length === 0 && (
        <EmptyState
          Icon={HistoryIcon}
          body={he.history.empty}
          action={
            <Button asChild>
              <Link href="/search" className="no-underline">
                {he.home.find}
              </Link>
            </Button>
          }
        />
      )}

      {sections.map(
        (phase) =>
          groups[phase].length > 0 && (
            <section key={phase} className="flex flex-col gap-2.5" aria-label={he.history[phase]}>
              <h2 className="text-[17px] font-bold">{he.history[phase]}</h2>
              {groups[phase].map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  phase={phase}
                  now={now}
                  highlight={booking.id === linked?.id}
                >
                  {phase !== "past" && booking.for_guest && (
                    <GuestLine
                      booking={booking}
                      disabled={!online}
                      onShare={() => setSharing(shareGroup(booking, state.data.bookings))}
                    />
                  )}
                  {phase === "running" && (
                    <div className="flex flex-wrap gap-2">
                      <VacateButton
                        booking={booking}
                        askFor={booking.id === linked?.id && link?.action === "vacate" && online ? link : null}
                        onVacated={() => {
                          setLink(null);
                          reload();
                        }}
                      />
                      {booking.extend_until && (
                        <Button variant="surface" disabled={!online} onClick={() => setExtending(booking)}>
                          {he.history.extend}
                        </Button>
                      )}
                      <ThankButton booking={booking} onThanked={reload} />
                    </div>
                  )}
                  {phase === "past" && booking.status !== "cancelled" && (
                    <ThankButton booking={booking} onThanked={reload} />
                  )}
                  {phase === "upcoming" && (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="surface" disabled={!online} onClick={() => setCancelling(booking)}>
                        {he.history.cancel}
                      </Button>
                      {booking.extend_until && (
                        <Button variant="surface" disabled={!online} onClick={() => setExtending(booking)}>
                          {he.history.extend}
                        </Button>
                      )}
                    </div>
                  )}
                </BookingCard>
              ))}
            </section>
          ),
      )}

      <ConfirmSheet
        question={
          cancelling ? he.history.confirmCancel(cancelling.number, periodLabel(cancelling.start, cancelling.end, now)) : null
        }
        confirmLabel={he.history.confirmCancelButton}
        busy={busy}
        onConfirm={() => cancelling && cancel(cancelling)}
        onCancel={() => setCancelling(null)}
      />
      <ShareSheet
        bookings={shared}
        mode={reminding ? "remind" : "invite"}
        onClose={() => {
          setSharing(null);
          setLink(null);
        }}
        onChanged={reload}
      />
      <ExtendSheet
        booking={sheetBooking}
        onClose={() => {
          setExtending(null);
          setLink(null);
        }}
        onExtended={() => {
          setExtending(null);
          setLink(null);
          reload();
        }}
      />
    </>
  );
}

/** A guest booking: whether the guest marked "חניתי כאן", and the share button. */
// "תודה" to the spot's owners, once per booking that started (design 11.1.5).
function ThankButton({ booking, onThanked }: { booking: Booking; onThanked: () => void }) {
  const [busy, setBusy] = useState(false);
  if (booking.thanked) return <p className="text-[14px] font-semibold">{he.history.thanked}</p>;

  async function thank() {
    setBusy(true);
    const answer = await run(
      api.POST("/api/bookings/{booking_id}/thanks", { params: { path: { booking_id: booking.id } } }),
    );
    setBusy(false);
    if (!answer.ok) {
      toast(messageFor(answer.code), { tone: "error" });
      return;
    }
    toast(he.history.thankSent);
    onThanked();
  }

  return (
    <div>
      <Button variant="surface" needsNetwork disabled={busy} aria-label={he.history.thankLabel(booking.number)} onClick={thank}>
        {he.history.thank}
      </Button>
    </div>
  );
}

function GuestLine({ booking, disabled, onShare }: { booking: Booking; disabled: boolean; onShare: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {booking.guest_claimed_at && (
        <p className="text-[14px] font-semibold">{he.guests.claimedAt(formatTime(booking.guest_claimed_at))}</p>
      )}
      <Button variant="secondary" disabled={disabled} onClick={onShare}>
        {he.guests.share}
      </Button>
    </div>
  );
}

function BookingCard({
  booking,
  phase,
  now,
  highlight = false,
  children,
}: {
  booking: Booking;
  phase: Phase;
  now: Date;
  highlight?: boolean;
  children?: React.ReactNode;
}) {
  // A confirmed booking whose start has passed is running; the tick marks it within minutes.
  const status = phase === "running" && booking.status === "confirmed" ? "active" : booking.status;
  const reason = booking.status === "cancelled" && booking.cancel_reason;
  const place = placeOf(booking);
  return (
    <article
      id={`booking-${booking.id}`}
      className={cn(
        "flex scroll-mt-20 flex-col gap-2 rounded-card border-ink px-4 py-3 shadow-hard-md",
        phase === "past" ? "bg-chip" : "bg-surface",
        highlight && "outline-4 outline-offset-2 outline-primary",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[20px] font-bold">{he.spot(booking.number)}</span>
        <span className="flex gap-1.5">
          {booking.for_guest && (
            <span className="rounded-full border-2 border-ink bg-surface px-2.5 py-0.5 text-[13px] font-semibold">
              {he.history.guest}
            </span>
          )}
          <span
            className={cn(
              "rounded-full border-2 border-ink px-2.5 py-0.5 text-[13px] font-semibold",
              status === "active" && "bg-free",
              status === "confirmed" && "bg-primary",
              status === "overstay" && "bg-urgent text-urgent-foreground",
              (status === "completed" || status === "cancelled") && "bg-surface",
            )}
          >
            {he.history.status[status]}
          </span>
        </span>
      </div>
      <p className="text-[15px]">{periodLabel(booking.start, booking.end, now)}</p>
      {place && <p className="text-[14px] text-muted-foreground">{place}</p>}
      {reason && reason in he.history.cancelReason && (
        <p className="text-[14px] text-muted-foreground">
          {he.history.cancelReason[reason as keyof typeof he.history.cancelReason]}
        </p>
      )}
      {phase !== "past" && <ContactButtons role={he.contact.owner} contacts={booking.owners} />}
      {children}
    </article>
  );
}
