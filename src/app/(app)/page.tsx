// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { ChevronLeftIcon, CircleAlertIcon, ClockIcon, SearchIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useCurrentMe } from "@/components/app-shell";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { PublishSheet } from "@/components/publish-sheet";
import { RequestCard } from "@/components/request-card";
import { ErrorState, Skeleton } from "@/components/states";
import { Road, ToyCar } from "@/components/toy-car";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { VacateButton } from "@/components/vacate-button";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { currentBooking, NOW_WINDOW_MINUTES, placeOf } from "@/lib/bookings";
import { useOnline } from "@/lib/online";
import { addMinutes, formatTime, minutesUntil } from "@/lib/time";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

type Booking = Schemas["MyBookingOut"];
type Spot = Schemas["SpotAvailabilityOut"];
type Home = { bookings: Booking[]; freeNow: number };

async function loadHome(): Promise<ApiResult<Home>> {
  const now = new Date();
  const [bookings, search] = await Promise.all([
    run(api.GET("/api/bookings")),
    run(
      api.GET("/api/search", {
        params: {
          query: { start: now.toISOString(), end: addMinutes(now, NOW_WINDOW_MINUTES).toISOString() },
        },
      }),
    ),
  ]);
  if (!bookings.ok) return bookings;
  if (!search.ok) return search;
  return { ok: true, data: { bookings: bookings.data.bookings, freeNow: search.data.full_count } };
}

// Home (design 12.5.1, docs/mockups/home-toy.html). Requests from the building
// reach only owners, so only they load the request card. An open "taken" report
// has no card here (open issue 8): "החנייה שלי תפוסה" opens it again.
export default function HomePage() {
  const me = useCurrentMe();
  const now = useNow();
  const { state, reload } = useLoad(loadHome);
  const [publishing, setPublishing] = useState(false);
  const owner = me.memberships.some((m) => m.status === "active" && m.spots.length > 0);

  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  const active = state.status === "ready" ? currentBooking(state.data.bookings, now) : null;

  return (
    <>
      {state.status === "loading" ? <Skeleton className="h-44" /> : active && <ActiveCard booking={active} now={now} onVacated={reload} />}

      <Button asChild size="lg" className="gap-2.5">
        <Link href="/search" className="no-underline">
          <SearchIcon className="size-[22px]" strokeWidth={2.8} aria-hidden />
          {he.home.find}
        </Link>
      </Button>

      {owner && (
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="free"
            className="h-[84px] flex-col gap-2 rounded-button text-[15px] whitespace-normal shadow-hard-lg"
            onClick={() => setPublishing(true)}
          >
            <UploadIcon className="size-6" strokeWidth={2.6} aria-hidden />
            {he.home.publish}
          </Button>
          <ReportOccupied />
        </div>
      )}

      {state.status === "ready" ? (
        <FreeNow count={state.data.freeNow} />
      ) : (
        <Skeleton className="h-[52px] rounded-full" />
      )}

      {owner && <RequestCard />}

      {owner && <PublishSheet open={publishing} onOpenChange={setPublishing} onPublished={reload} />}
    </>
  );
}

function ActiveCard({ booking, now, onVacated }: { booking: Booking; now: Date; onVacated: () => void }) {
  const place = placeOf(booking);
  const overstay = booking.status === "overstay" || new Date(booking.end) <= now;
  return (
    <section
      aria-label={he.home.activeLabel}
      className="flex flex-col gap-2.5 rounded-card border-ink bg-surface px-4 py-3.5 shadow-hard-lg"
    >
      <div className="flex items-center justify-between">
        <span className="text-[28px] leading-[1.1] font-bold">{he.spot(booking.number)}</span>
        <span
          className={
            overstay
              ? "inline-flex h-[30px] items-center gap-1.5 rounded-full border-2 border-ink bg-urgent px-3 text-[14px] font-semibold text-urgent-foreground"
              : "inline-flex h-[30px] items-center gap-1.5 rounded-full border-2 border-ink bg-free px-3 text-[14px] font-semibold"
          }
        >
          <ClockIcon className="size-3.5" strokeWidth={2.6} aria-hidden />
          {overstay ? he.home.overstay : he.time.left(minutesUntil(booking.end, now))}
        </span>
      </div>
      <span className="text-[14px] text-muted-foreground">
        {[he.home.yoursUntil(formatTime(booking.end)), place].filter(Boolean).join(", ")}
      </span>
      <Road>
        <ToyCar />
        <VacateButton booking={booking} onVacated={onVacated} />
      </Road>
    </section>
  );
}

/** "החנייה שלי תפוסה": pick the spot (if there are several), confirm, report. */
function ReportOccupied() {
  const router = useRouter();
  const online = useOnline();
  const [spots, setSpots] = useState<Spot[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    const answer = await run(api.GET("/api/availability"));
    setBusy(false);
    if (!answer.ok) return toast(messageFor(answer.code), { tone: "error" });
    if (answer.data.spots.length === 0) return toast(he.occupied.noSpots, { tone: "error" });
    setSpots(answer.data.spots);
  }

  async function report(spot: Spot) {
    setBusy(true);
    const answer = await run(api.POST("/api/occupied", { body: { spot_id: spot.spot_id } }));
    setBusy(false);
    if (!answer.ok) return toast(messageFor(answer.code), { tone: "error" });
    setSpots(null);
    router.push(`/occupied/${answer.data.id}`);
  }

  const only = spots?.length === 1 ? spots[0] : null;
  return (
    <>
      <Button
        variant="urgent"
        className="h-[84px] flex-col gap-2 rounded-button text-[15px] whitespace-normal shadow-hard-lg"
        disabled={!online || busy}
        onClick={start}
      >
        <CircleAlertIcon className="size-6" strokeWidth={2.6} aria-hidden />
        {he.home.occupied}
      </Button>
      <ConfirmSheet
        question={only ? he.occupied.confirm(only.number) : null}
        confirmLabel={he.occupied.confirmButton}
        busy={busy}
        onConfirm={() => only && report(only)}
        onCancel={() => setSpots(null)}
      />
      <Sheet open={spots !== null && spots.length > 1} onOpenChange={(open) => !open && setSpots(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{he.occupied.pick}</SheetTitle>
            <SheetDescription>{he.occupied.pickHelp}</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-2.5">
            {spots?.map((spot) => (
              <Button
                key={spot.spot_id}
                variant="surface"
                size="lg"
                className="justify-between"
                disabled={busy || !online}
                onClick={() => report(spot)}
              >
                <span>{he.spot(spot.number)}</span>
                <span className="text-[14px] font-semibold text-muted-foreground">{placeOf(spot)}</span>
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function FreeNow({ count }: { count: number }) {
  return (
    <Link
      href="/search"
      className="flex min-h-[52px] items-center justify-between rounded-full border-ink bg-surface ps-4 pe-2.5 no-underline shadow-hard-md"
    >
      <span className="flex items-center gap-2 text-[15px] font-semibold">
        {/* The spaces keep the words apart for screen readers; flex hides them. */}
        {he.home.freeNow}{" "}
        <span className="flex size-8 items-center justify-center rounded-full border-2 border-ink bg-free text-[17px] font-bold">
          {count}
        </span>{" "}
        {he.home.spots(count)}
        <span className="sr-only">, {he.home.toList}</span>
      </span>
      <ChevronLeftIcon className="size-[18px]" strokeWidth={2.8} aria-hidden />
    </Link>
  );
}
