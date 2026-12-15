// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { ChevronLeftIcon, CircleAlertIcon, ClockIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { useCurrentMe } from "@/components/app-shell";
import { BookSheet, type BookPlan } from "@/components/book-sheet";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { Curb, MeterDial } from "@/components/meter";
import { Notice } from "@/components/notice";
import { PublishSheet } from "@/components/publish-sheet";
import { RequestCard } from "@/components/request-card";
import { ErrorState, Skeleton } from "@/components/states";
import { TicketNotches } from "@/components/ticket";
import { Road, ToyCar } from "@/components/toy-car";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { VacateButton } from "@/components/vacate-button";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import {
  activeView,
  currentBooking,
  freeNow,
  homeWindow,
  placeOf,
  untilLabel,
  type ActiveView,
  type FreeSpot,
} from "@/lib/bookings";
import { type Limits, limitsOf } from "@/lib/limits";
import { useOnline } from "@/lib/online";
import { HOME_REFRESH_MS, useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { useTheme } from "@/lib/use-theme";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Booking = Schemas["MyBookingOut"];
type Spot = Schemas["SpotAvailabilityOut"];
type Report = Schemas["ReportOut"];
/**
 * free is null when the search failed, and reports empty when they failed: both are
 * secondary, so home still shows (CR-2). start is where "להזמין" books from.
 */
type Home = { bookings: Booking[]; free: { start: string; spots: FreeSpot[] } | null; reports: Report[] };

async function loadHome(limits: Limits): Promise<ApiResult<Home>> {
  const { start, end } = homeWindow(new Date(), limits);
  const [bookings, search, reports] = await Promise.all([
    run(api.GET("/api/bookings")),
    run(api.GET("/api/search", { params: { query: { start: start.toISOString(), end: end.toISOString() } } })),
    run(api.GET("/api/occupied")),
  ]);
  if (!bookings.ok) return bookings;
  return {
    ok: true,
    data: {
      bookings: bookings.data.bookings,
      free: search.ok ? { start: search.data.start, spots: freeNow(search.data, limits) } : null,
      reports: reports.ok ? reports.data.reports : [],
    },
  };
}

// Home (design 12.5.1, docs/mockups/home-toy-v3.html): the running booking, a request
// from the building, what is free now, then publish and "taken". Search is in the
// header and the tab bar. The request card shows everyone their own open requests, and
// owners also the building's (decision 32). An open "taken" report gets a red card on top (open issue 8),
// for whoever the API returns it to.
export default function HomePage() {
  const me = useCurrentMe();
  const now = useNow();
  const theme = useTheme();
  const ticket = theme === "ticket";
  const seventies = theme === "seventies";
  const meter = theme === "meter";
  const { max_booking_minutes, max_days_ahead, max_future_bookings } = limitsOf(me);
  const load = useCallback(
    () => loadHome({ max_booking_minutes, max_days_ahead, max_future_bookings }),
    [max_booking_minutes, max_days_ahead, max_future_bookings],
  );
  const { state, reload } = useLoad(load, { refresh: HOME_REFRESH_MS });
  const [publishing, setPublishing] = useState(false);
  const [plan, setPlan] = useState<BookPlan | null>(null);
  const owner = me.memberships.some((m) => m.status === "active" && m.spots.length > 0);

  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  const active = state.status === "ready" ? currentBooking(state.data.bookings, now) : null;
  const card = active && { booking: active, view: activeView(active, now), onVacated: reload };

  return (
    <>
      {/* The mockup shows no title; screen readers still get one (CR-24). */}
      <h1 className="sr-only">{he.nav.home}</h1>
      {state.status === "ready" && state.data.reports.map((report) => <ReportCard key={report.id} report={report} />)}
      {state.status === "loading" ? (
        <Skeleton className="h-44" />
      ) : (
        card &&
        (ticket ? (
          <TicketActiveCard {...card} />
        ) : seventies ? (
          <SeventiesActiveCard {...card} />
        ) : meter ? (
          <MeterActiveCard {...card} />
        ) : (
          <ActiveCard {...card} />
        ))
      )}

      {/* Everyone sees their own open requests here; owners also see the building's (decision 32). */}
      <RequestCard />

      {state.status === "ready" ? (
        <FreeNow free={state.data.free} onBook={setPlan} />
      ) : (
        <Skeleton className="h-36 rounded-card" />
      )}

      {owner && (
        <div className="grid grid-cols-2 gap-3">
          {/* The 70s publish button is cream paper with a red arrow, the meter's white with a blue one. */}
          <Button
            variant={seventies || meter ? "surface" : "free"}
            className={cn(gridButton, "seventies:border-0 meter:border-0")}
            onClick={() => setPublishing(true)}
          >
            <UploadIcon className="size-6 seventies:text-stripe-3 meter:text-secondary" strokeWidth={2.6} aria-hidden />
            {he.home.publish}
            <TicketNotches />
            <Curb tone="blue" />
          </Button>
          <ReportOccupied />
        </div>
      )}

      <BookSheet plan={plan} onClose={() => setPlan(null)} onBooked={reload} />
      {owner && <PublishSheet open={publishing} onOpenChange={setPublishing} onPublished={reload} />}
    </>
  );
}

/**
 * An open "my spot is taken" report (open issue 8): the spot's resident, the booker
 * asked to move, or, once it went to the building, every resident who hasn't answered.
 * Their text matches the notification. It goes when the report closes or they answer.
 */
function ReportCard({ report }: { report: Report }) {
  const title =
    report.role === "owner"
      ? he.occupied.homeMine(report.number)
      : report.role === "booker"
        ? he.occupied.homeAsked(report.number)
        : he.occupied.homeAll(report.number);
  return (
    <Link
      href={`/occupied/${report.id}`}
      className="flex min-h-12 items-center gap-2.5 rounded-card border-ink bg-urgent px-4 py-3.5 text-urgent-foreground no-underline shadow-hard-lg"
    >
      <CircleAlertIcon className="size-6 shrink-0" strokeWidth={2.6} aria-hidden />
      <span className="flex-1 text-[17px] leading-tight font-bold">{title}</span>
      {/* The space keeps the words apart for screen readers; flex hides it. */}{" "}
      <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold">
        {he.occupied.homeOpen}
        <ChevronLeftIcon className="size-4" strokeWidth={2.8} aria-hidden />
      </span>
    </Link>
  );
}

/** Home's two square buttons. The 70s rounds them less than its pill buttons; the meter puts a curb under them. */
const gridButton =
  "relative h-[84px] flex-col gap-2 rounded-button px-2 text-[15px] whitespace-normal shadow-hard-lg ticket:font-bold seventies:h-[82px] seventies:gap-1.5 seventies:rounded-[26px] seventies:font-extrabold meter:h-[86px] meter:gap-1.5 meter:overflow-hidden meter:pb-3 meter:font-bold";

/**
 * The running booking's card. activeView says what it shows; each theme draws it
 * its own way, with the same VacateButton (CR-34).
 */
type ActiveCardProps = { booking: Booking; view: ActiveView; onVacated: () => void };

function ActiveCard({ booking, view, onVacated }: ActiveCardProps) {
  return (
    <section
      aria-label={he.home.activeLabel}
      className="flex flex-col gap-2.5 rounded-card border-ink bg-surface px-4 py-3.5 shadow-hard-lg"
    >
      <div className="flex items-center justify-between">
        <span className="text-[28px] leading-[1.1] font-bold">{he.spot(view.number)}</span>
        <span
          className={
            view.overstay
              ? "inline-flex h-[30px] items-center gap-1.5 rounded-full border-2 border-ink bg-urgent px-3 text-[14px] font-semibold text-urgent-foreground"
              : "inline-flex h-[30px] items-center gap-1.5 rounded-full border-2 border-ink bg-free px-3 text-[14px] font-semibold"
          }
        >
          <ClockIcon className="size-3.5" strokeWidth={2.6} aria-hidden />
          {view.leftLabel}
        </span>
      </div>
      <span className="text-[14px] text-muted-foreground">
        {[he.home.yoursUntil(view.until), view.place].filter(Boolean).join(", ")}
      </span>
      <Road>
        <ToyCar />
        <VacateButton booking={booking} onVacated={onVacated} />
      </Road>
    </section>
  );
}

/**
 * The "כרטיס חניון" active card (docs/mockups/home-ticket.html): a yellow ticket
 * with the spot on the right, a tear line, and a stub with the time and "פיניתי".
 */
function TicketActiveCard({ booking, view, onVacated }: ActiveCardProps) {
  return (
    <section aria-label={he.home.activeLabel} className="relative flex min-h-[136px] items-stretch rounded-card bg-primary">
      <div className="flex flex-1 flex-col items-start justify-center gap-[5px] px-[18px] py-3.5">
        <span className="font-heading text-[46px] leading-none">{he.spot(view.number)}</span>
        <span className="text-[15px] font-semibold">{he.home.yoursUntil(view.until)}</span>
        {view.place && <span className="text-[13px] text-muted-foreground">{view.place}</span>}
      </div>
      {/* The tear line, with a cut at each end of it (the card's padding is 14px). */}
      <div aria-hidden className="relative my-3.5 w-0 border-s-[3px] border-dotted border-ink">
        <span className="absolute -top-6 left-1/2 size-5 -translate-x-1/2 rounded-full bg-background" />
        <span className="absolute -bottom-6 left-1/2 size-5 -translate-x-1/2 rounded-full bg-background" />
      </div>
      {/* The stub grows for a long time ("עוד 11 שעות ו-5 דק׳"), up to about half the card. */}
      <div className="flex max-w-[48%] min-w-[118px] flex-none flex-col items-center justify-center gap-2.5 px-2 py-2.5">
        <span
          className={cn(
            "inline-flex min-h-[30px] items-center gap-1 rounded-[15px] border-2 border-ink px-2 py-0.5 text-center text-[13px] leading-tight font-bold",
            view.overstay ? "bg-urgent" : "bg-free",
          )}
        >
          <ClockIcon className="size-[13px] shrink-0" strokeWidth={2.6} aria-hidden />
          {view.leftLabel}
        </span>
        <VacateButton
          booking={booking}
          onVacated={onVacated}
          className="w-[92px] rounded-full bg-ink px-0 text-[15px] text-primary"
        />
      </div>
    </section>
  );
}

/**
 * The "שנות ה-70" active card (docs/mockups/home-70s.html): cream paper with the
 * spot and the time on top, and "שלך עד" with "פיניתי" below.
 */
function SeventiesActiveCard({ booking, view, onVacated }: ActiveCardProps) {
  return (
    <section aria-label={he.home.activeLabel} className="flex flex-col gap-2 rounded-card bg-surface px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="shrink-0 text-[30px] leading-[1.1] font-black tracking-[-0.5px]">{he.spot(view.number)}</span>
        <span
          className={cn(
            "inline-flex min-h-7 items-center gap-1.5 rounded-[14px] px-3 py-0.5 text-center text-[13px] leading-tight font-bold",
            view.overstay ? "bg-urgent" : "bg-free",
          )}
        >
          <ClockIcon className="size-3.5 shrink-0" strokeWidth={2.6} aria-hidden />
          {view.leftLabel}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-[15px] font-bold">{he.home.yoursUntil(view.until)}</span>
          {view.place && <span className="text-[13px] text-muted-foreground">{view.place}</span>}
        </div>
        <VacateButton
          booking={booking}
          onVacated={onVacated}
          className="shrink-0 rounded-full bg-ink px-5 seventies:border-0 text-[15px] font-extrabold text-surface"
        />
      </div>
    </section>
  );
}

/**
 * The "מדחן" active card (docs/mockups/home-meter.html): a parking-sign blue card
 * with the spot, "שלך עד" and "פיניתי", and the meter's dial with the time left.
 */
function MeterActiveCard({ booking, view, onVacated }: ActiveCardProps) {
  return (
    <section
      aria-label={he.home.activeLabel}
      className="flex items-center justify-between gap-3 rounded-[28px] bg-secondary py-3.5 ps-[18px] pe-3.5 shadow-[0_6px_0_var(--secondary-edge)]"
    >
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <span className="condensed text-[38px] leading-none font-extrabold">{he.spot(view.number)}</span>
        <span className="text-[15px] font-semibold">{he.home.yoursUntil(view.until)}</span>
        {view.place && <span className="text-[13px] text-sign-muted">{view.place}</span>}
        {view.overstay && (
          <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-urgent px-3 text-[13px] font-bold">
            <ClockIcon className="size-3.5 shrink-0" strokeWidth={2.6} aria-hidden />
            {he.home.overstay}
          </span>
        )}
        <VacateButton
          booking={booking}
          onVacated={onVacated}
          className="mt-1.5 rounded-full text-[16px] meter:border-0 font-extrabold text-secondary"
        />
      </div>
      <MeterDial minutes={view.left} label={view.leftLabel} />
    </section>
  );
}

/** "החנייה שלי תפוסה": pick the spot (if there are several), confirm, report. */
function ReportOccupied() {
  const router = useRouter();
  const online = useOnline();
  const [spots, setSpots] = useState<Spot[] | null>(null);
  const [busy, setBusy] = useState(false);
  // Why a report from the list failed; the one-spot sheet shows its own (CR-22).
  const [failed, setFailed] = useState<string | null>(null);

  async function start() {
    setFailed(null);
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
    if (!answer.ok) return messageFor(answer.code);
    setSpots(null);
    router.push(`/occupied/${answer.data.id}`);
  }

  const only = spots?.length === 1 ? spots[0] : null;
  return (
    <>
      <Button variant="urgent" className={gridButton} disabled={!online || busy}
        onClick={start}
      >
        <CircleAlertIcon className="size-6" strokeWidth={2.6} aria-hidden />
        {he.home.occupied}
        <TicketNotches />
        <Curb tone="red" />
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
          {failed && <Notice tone="error">{failed}</Notice>}
          <div className="flex flex-col gap-2.5">
            {spots?.map((spot) => (
              <Button
                key={spot.spot_id}
                variant="surface"
                size="lg"
                className="justify-between"
                disabled={busy || !online}
                onClick={async () => setFailed((await report(spot)) ?? null)}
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

/**
 * "פנויות עכשיו" (CR-2, docs/mockups/home-toy-v3.html): how many spots are free from
 * now for the next hour, the two free longest, each with "להזמין" from now until its
 * free time ends, and "ועוד" to the search. With none, a link to ask the building.
 */
function FreeNow({ free, onBook }: { free: Home["free"]; onBook: (plan: BookPlan) => void }) {
  const theme = useTheme();
  const now = useNow();
  const shown = free?.spots.slice(0, 2) ?? [];
  const rest = free ? free.spots.length - shown.length : 0;
  const count = free?.spots.length ?? 0;
  return (
    <section
      aria-label={free ? he.home.freeNowLabel(count) : he.home.freeNow}
      className="flex flex-col gap-3 rounded-card border-ink bg-surface px-4 pt-3.5 pb-4 shadow-hard-lg meter:overflow-hidden meter:pt-0"
    >
      {/* The meter's head is a blue band across the card, as on the request card. */}
      <div className="flex min-h-12 items-center justify-between gap-2 meter:-mx-4 meter:bg-secondary meter:px-4 meter:text-secondary-foreground">
        <span
          className={cn(
            "flex gap-2 text-[17px] font-semibold seventies:font-bold meter:font-bold",
            theme === "toy" || theme === "meter" ? "items-center" : "items-baseline",
          )}
        >
          {/* The spaces keep the words apart for screen readers; flex hides them. */}
          {free === null ? (
            he.home.freeNowUnknown
          ) : (
            <>
              {he.home.freeNow}{" "}
              {theme === "ticket" ? (
                <span className="font-heading text-[26px] leading-none">{count}</span>
              ) : theme === "seventies" ? (
                <span className="text-[24px] leading-none font-black">{count}</span>
              ) : (
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full border-2 border-ink text-[17px] font-bold meter:border-0 meter:font-extrabold",
                    count > 0 ? "bg-free" : "bg-surface",
                  )}
                >
                  {count}
                </span>
              )}{" "}
              {he.home.spots(count)}
            </>
          )}
        </span>
        {(rest > 0 || free === null) && (
          <Link href="/search" className={moreLink}>
            {free === null ? he.home.toSearch : he.home.more(rest)}
            <ChevronLeftIcon className="size-3.5" strokeWidth={2.8} aria-hidden />
          </Link>
        )}
      </div>
      {shown.length > 0 && (
        <ul className="flex flex-col gap-2.5">
          {shown.map((spot) => (
            <li
              key={spot.spot_id}
              className="flex min-h-[68px] items-center justify-between gap-2.5 rounded-[18px] border-2 border-ink py-2 ps-3.5 pe-2"
            >
              <div className="flex min-w-0 flex-col">
                <span className="text-[21px] leading-[1.15] font-bold">{he.spot(spot.number)}</span>
                <span className="text-[14px] text-muted-foreground">
                  {[he.home.freeUntil(untilLabel(spot.until, now)), spot.place].filter(Boolean).join(" · ")}
                </span>
              </div>
              <Button
                variant="secondary"
                className="shrink-0 px-3.5 ticket:rounded-full meter:rounded-full meter:font-bold"
                aria-label={he.home.bookSpot(spot.number)}
                needsNetwork
                onClick={() =>
                  free && onBook({ start: free.start, end: spot.until, spots: [{ spot_id: spot.spot_id, number: spot.number }] })
                }
              >
                {he.home.book}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {free !== null && count === 0 && (
        <>
          <p className="text-[15px] leading-[1.45] text-muted-foreground">{he.home.noneFree}</p>
          <Link href="/requests/new" className={cn(moreLink, "self-start meter:text-secondary")}>
            {he.home.askBuilding}
            <ChevronLeftIcon className="size-3.5" strokeWidth={2.8} aria-hidden />
          </Link>
        </>
      )}
    </section>
  );
}

/** The card's text links, blue as on the request card (the 70s in its deep rust, the meter's band in its ink). */
const moreLink =
  "inline-flex min-h-12 shrink-0 items-center gap-0.5 text-[14px] font-semibold text-secondary no-underline seventies:font-extrabold seventies:text-danger meter:font-bold meter:text-secondary-foreground";
