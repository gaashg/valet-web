// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CarIcon, CheckIcon, CircleCheckBigIcon, LinkIcon, NavigationIcon } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { AboutLink } from "@/components/about-link";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { svgPoints, polygonCenter, type Point } from "@/lib/admin";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { useOnline } from "@/lib/online";
import { periodLabel, placeOf } from "@/lib/bookings";
import {
  deviceToken,
  keepDeviceToken,
  navigationLinks,
  newVisit,
  tokenFromHash,
  viewAnswered,
  viewFlags,
} from "@/lib/guests";
import { formatTime, minutesUntil } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Spot = Schemas["GuestSpotOut"];
// openapi-fetch's response types turn the polygon's [x, y] pairs into number[] (as in the map editor).
type PlanSpot = Omit<Schemas["PlanSpotOut"], "polygon"> & { polygon: number[][] };
type Plan = Omit<Schemas["PlanOut"], "spots"> & { spots: PlanSpot[] };
type View = Omit<Schemas["GuestViewOut"], "plans"> & { plans: Plan[] };

type PageState =
  | { status: "loading" }
  | { status: "invalid" }
  | { status: "released" }
  | { status: "in_use" }
  | { status: "error"; code: string }
  | { status: "ready"; view: View };

// Design 7.10 item 6: other guests see a taken spot within 15 seconds, and at once
// when they come back to the page.
const POLL_MS = 15_000;
// How long a card stays marked after its spot is tapped on the plan (CR-26).
const PICK_MS = 4_000;

function subscribeHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

/** The link's token, from the part after "#". Undefined until the page runs in the browser. */
function useLinkToken(): string | null | undefined {
  return useSyncExternalStore(
    subscribeHash,
    () => tokenFromHash(window.location.hash),
    () => undefined,
  );
}

/** The guest page (screen 20, design 12.5.5). No account: the link is the key. */
export function GuestPage() {
  const token = useLinkToken();
  const now = useNow();
  const [state, setState] = useState<PageState>({ status: "loading" });
  const [plans, setPlans] = useState<Plan[]>([]);
  const [asking, setAsking] = useState<{ kind: "park" | "vacate"; spot: Spot } | null>(null);
  const [busy, setBusy] = useState(false);
  // The card of the spot last tapped on the plan: a new object for each tap, so the
  // mark's timer starts over.
  const [picked, setPicked] = useState<{ bookingId: string } | null>(null);

  useEffect(() => {
    if (!picked) return;
    const timer = setTimeout(() => setPicked(null), PICK_MS);
    return () => clearTimeout(timer);
  }, [picked]);

  const apply = useCallback((answer: ApiResult<View>, withPlans: boolean) => {
    if (answer.ok) {
      if (answer.data.released) {
        setState({ status: "released" });
        return;
      }
      // Every spot is taken, and none from this browser: nothing more to show (DR-17).
      if (answer.data.in_use) {
        setState({ status: "in_use" });
        return;
      }
      setState({ status: "ready", view: answer.data });
      if (withPlans) setPlans(answer.data.plans);
    } else if (answer.code === "PASS_INVALID") {
      setState({ status: "invalid" });
    } else {
      // A failed refresh keeps the page as it was.
      const code = answer.code;
      setState((last) => (last.status === "ready" ? last : { status: "error", code }));
    }
  }, []);

  // Kept across loads: the first answer counts as a visit, and the plans come again
  // only when their links are about to expire (CR-18).
  const visit = useRef(newVisit());

  const refresh = useCallback(() => {
    if (!token) return;
    const flags = viewFlags(visit.current, token, Date.now());
    const body = { token, device: deviceToken(), ...flags };
    run(api.POST("/api/pass/view", { body })).then((answer) => {
      if (viewAnswered(visit.current, token, flags, answer, Date.now())) apply(answer, flags.plans);
    });
  }, [token, apply]);

  // Load the page, then keep it fresh.
  useEffect(() => {
    if (!token) return;
    refresh();
    const again = () => {
      if (!visit.current.stopped && document.visibilityState === "visible") refresh();
    };
    const timer = setInterval(again, POLL_MS);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [token, refresh]);

  async function confirm() {
    if (!asking || !token) return;
    const { kind, spot } = asking;
    setBusy(true);
    // A failure to try again stays in the sheet (CR-22); a spot that's gone closes it.
    let failed: string | null = null;
    if (kind === "park") {
      const answer = await run(
        api.POST("/api/pass/claim", { body: { token, booking_id: spot.booking_id, device: deviceToken() } }),
      );
      if (answer.ok) {
        keepDeviceToken(answer.data.device);
        apply({ ok: true, data: answer.data.view }, false);
        toast(he.guests.parked(spot.number));
      } else if (answer.code === "ALREADY_CLAIMED" || answer.code === "BOOKING_CLOSED") {
        toast(he.guests.alreadyClaimed(spot.number), { tone: "error" });
        refresh();
      } else if (answer.code === "PASS_INVALID") {
        setState({ status: "invalid" });
      } else {
        failed = messageFor(answer.code);
      }
    } else {
      const device = deviceToken();
      const answer = device
        ? await run(api.POST("/api/pass/vacate", { body: { token, booking_id: spot.booking_id, device } }))
        : ({ ok: false, status: 403, code: "NOT_YOUR_CLAIM" } as const);
      if (answer.ok) apply(answer, false);
      else if (answer.code === "PASS_INVALID") setState({ status: "invalid" });
      else {
        failed = messageFor(answer.code);
        refresh();
      }
    }
    setBusy(false);
    if (failed) return failed;
    setAsking(null);
  }

  if (token === undefined) return <GuestFrame><ScreenSkeleton /></GuestFrame>;
  if (token === null || state.status === "invalid") {
    return (
      <GuestFrame>
        <Message title={he.guests.invalid} detail={he.guests.invalidHelp} icon={<LinkIcon className="size-12" strokeWidth={2.4} aria-hidden />} />
      </GuestFrame>
    );
  }
  if (state.status === "released") {
    return (
      <GuestFrame>
        <Message title={he.guests.released} icon={<CircleCheckBigIcon className="size-12" strokeWidth={2.4} aria-hidden />} />
      </GuestFrame>
    );
  }
  if (state.status === "in_use") {
    return (
      <GuestFrame>
        <Message title={he.guests.inUse} detail={he.guests.inUseHelp} icon={<CarIcon className="size-12" strokeWidth={2.4} aria-hidden />} />
      </GuestFrame>
    );
  }
  if (state.status === "loading") return <GuestFrame><ScreenSkeleton /></GuestFrame>;
  if (state.status === "error") {
    return (
      <GuestFrame>
        <ErrorState code={state.code} onRetry={refresh} />
      </GuestFrame>
    );
  }

  const { view } = state;
  const spots = view.spots;
  const lastEnd = spots.map((s) => s.end).sort()[spots.length - 1];
  const nav = view.address ? navigationLinks(view.address) : null;

  return (
    <GuestFrame building={view.building}>
      <h1 className="text-[28px] leading-tight font-bold">
        {spots.length === 1 ? he.guests.titleOne : he.guests.titleMany}
      </h1>

      {plans.map((plan) => (
        <PlanView key={plan.floor} plan={plan} spots={spots} onPick={(bookingId) => setPicked({ bookingId })} />
      ))}

      <ul className="flex flex-col gap-3">
        {spots.map((spot) => (
          <li key={spot.booking_id}>
            <SpotCard
              spot={spot}
              now={now}
              picked={picked?.bookingId === spot.booking_id}
              onAsk={(kind) => setAsking({ kind, spot })}
            />
          </li>
        ))}
      </ul>

      {view.booker && <p className="text-[15px] font-semibold">{he.guests.bookedBy(view.booker)}</p>}

      {(view.instructions || nav) && (
        <section className="flex flex-col gap-3 rounded-card border-ink bg-surface p-4 shadow-hard-md">
          {view.instructions && (
            <>
              <h2 className="text-[17px] font-bold">{he.guests.instructions}</h2>
              <p className="text-[15px] whitespace-pre-line">{view.instructions}</p>
            </>
          )}
          {nav && (
            <div className="grid grid-cols-2 gap-3">
              <Button asChild variant="secondary">
                <a href={nav.waze} target="_blank" rel="noopener noreferrer">
                  <NavigationIcon strokeWidth={2.6} aria-hidden />
                  {he.guests.waze}
                </a>
              </Button>
              <Button asChild variant="secondary">
                <a href={nav.maps} target="_blank" rel="noopener noreferrer">
                  <NavigationIcon strokeWidth={2.6} aria-hidden />
                  {he.guests.maps}
                </a>
              </Button>
            </div>
          )}
        </section>
      )}

      {lastEnd && (
        <p className="text-[13px] text-muted-foreground">
          {he.guests.leaveBy(formatTime(lastEnd))} {view.booker && he.guests.askBooker(view.booker)}
        </p>
      )}

      <ConfirmSheet
        question={
          asking
            ? asking.kind === "park"
              ? he.guests.parkQuestion(asking.spot.number)
              : he.guests.vacateQuestion(asking.spot.number)
            : null
        }
        confirmLabel={asking?.kind === "park" ? he.guests.parkConfirm : he.vacate.confirmButton}
        confirmVariant={asking?.kind === "park" ? "free" : "urgent"}
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setAsking(null)}
      />
    </GuestFrame>
  );
}

function GuestFrame({ building, children }: { building?: string | null; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-8">
      <div className="flex items-center gap-3">
        <Image src="/icons/icon-192.png" alt="" width={36} height={36} className="rounded-small border-ink" priority />
        <span className="text-[17px] font-semibold">{building || he.appName}</span>
      </div>
      {children}
      <AboutLink />
    </main>
  );
}

function Message({ title, detail, icon }: { title: string; detail?: string; icon: React.ReactNode }) {
  return (
    <section className="flex flex-col items-center gap-4 rounded-card border-ink bg-surface p-8 text-center shadow-hard-lg">
      {icon}
      <h1 className="text-[25px] leading-tight font-bold">{title}</h1>
      {detail && <p className="text-[15px] text-muted-foreground">{detail}</p>}
    </section>
  );
}

function stateText(spot: Spot): string {
  if (spot.state === "mine") return spot.claimed_at ? he.guests.mine(formatTime(spot.claimed_at)) : he.guests.taken;
  if (spot.state === "taken") return he.guests.taken;
  return he.guests.freeForYou;
}

function timeText(spot: Spot, now: Date): string {
  const period = periodLabel(spot.start, spot.end, now);
  const toStart = minutesUntil(spot.start, now);
  if (toStart > 0) return `${period} · ${he.guests.startsIn(he.time.left(toStart))}`;
  const toEnd = minutesUntil(spot.end, now);
  return toEnd > 0 ? `${period} · ${he.time.left(toEnd)}` : period;
}

function SpotCard({
  spot,
  now,
  picked,
  onAsk,
}: {
  spot: Spot;
  now: Date;
  picked: boolean;
  onAsk: (kind: "park" | "vacate") => void;
}) {
  const taken = spot.state === "taken";
  const online = useOnline();
  return (
    <article
      id={`spot-${spot.booking_id}`}
      tabIndex={-1}
      className={cn(
        "flex flex-col gap-3 rounded-card border-ink p-4 shadow-hard-md",
        // A tap on the plan moves the focus here, but a phone shows no focus ring
        // after a tap: the mark shows which card it was (CR-26).
        picked && "outline-4 outline-offset-2 outline-ring",
        taken ? "bg-surface/60" : spot.state === "mine" ? "bg-free" : "bg-surface",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            "flex size-14 shrink-0 items-center justify-center rounded-small border-ink text-[25px] font-bold",
            taken ? "bg-surface text-muted-foreground" : "bg-primary",
          )}
        >
          {taken ? <CheckIcon className="size-7" strokeWidth={3} /> : spot.number}
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-[17px] leading-snug font-bold">
            {he.guests.spotLine(spot.number, placeOf(spot), stateText(spot))}
          </h2>
          <p className="text-[15px]">{timeText(spot, now)}</p>
        </div>
      </div>
      {spot.state === "free" && (
        <Button variant="free" size="lg" onClick={() => onAsk("park")} needsNetwork>
          {he.guests.park}
        </Button>
      )}
      {spot.state === "mine" && (
        <>
          <Button variant="urgent" size="lg" disabled={!spot.can_vacate} onClick={() => onAsk("vacate")} needsNetwork>
            {he.vacate.button}
          </Button>
          {/* Ink, not grey: the card is green here. */}
          {!spot.can_vacate && <p className="text-[13px]">{he.guests.notStarted}</p>}
        </>
      )}
      {/* A guest may not know the app's banner: say it by the button (CR-29). Ink,
          not grey, since the card may be green. */}
      {!online && !taken && <p className="text-[13px] font-semibold">{he.guests.offline}</p>}
    </article>
  );
}

/** The floor plan: this link's spots stand out; other spots are outlines only (design 7.10 item 4). */
function PlanView({ plan, spots, onPick }: { plan: Plan; spots: Spot[]; onPick: (bookingId: string) => void }) {
  const byBooking = new Map(spots.map((s) => [s.booking_id, s]));
  const label = plan.floor ? he.guests.planOf(he.place.floor(plan.floor)) : he.guests.plan;
  const ratio = plan.width / plan.height;

  function focusCard(bookingId: string) {
    onPick(bookingId);
    const card = document.getElementById(`spot-${bookingId}`);
    card?.scrollIntoView({ behavior: "smooth", block: "center" });
    card?.focus({ preventScroll: true });
  }

  if (!plan.image_url) return <Notice>{he.guests.noPlanImage}</Notice>;

  return (
    <figure className="flex flex-col gap-1">
      {/* Image coordinates run left to right whatever the text direction. */}
      <div
        dir="ltr"
        className="relative mx-auto overflow-hidden rounded-small border-ink bg-surface"
        style={{ aspectRatio: `${plan.width} / ${plan.height}`, width: `min(100%, calc(50dvh * ${ratio}))` }}
      >
        {/* A signed URL from storage; next/image would need the storage host configured. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={plan.image_url} alt={label} className="absolute inset-0 size-full select-none" draggable={false} />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          {plan.spots.map((mark, index) => {
            const spot = mark.booking_id ? byBooking.get(mark.booking_id) : undefined;
            return (
              <polygon
                key={mark.booking_id ?? `other-${index}`}
                points={svgPoints(mark.polygon as Point[])}
                vectorEffect="non-scaling-stroke"
                className={cn(
                  !spot && "fill-none stroke-ink/50 stroke-1",
                  spot?.state === "free" && "fill-primary/70 stroke-ink stroke-[3]",
                  spot?.state === "mine" && "fill-free/70 stroke-ink stroke-[3]",
                  spot?.state === "taken" && "fill-muted-foreground/45 stroke-muted-foreground stroke-2",
                )}
              />
            );
          })}
        </svg>
        {plan.spots.map((mark) => {
          const spot = mark.booking_id ? byBooking.get(mark.booking_id) : undefined;
          if (!spot) return null;
          const [x, y] = polygonCenter(mark.polygon as Point[]);
          const taken = spot.state === "taken";
          return (
            <button
              key={spot.booking_id}
              type="button"
              onClick={() => focusCard(spot.booking_id)}
              aria-label={he.guests.spotLine(spot.number, "", stateText(spot))}
              className={cn(
                // The badge is 32px, as drawn; its hit area reaches 48px (CR-23).
                "absolute flex min-h-8 min-w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-0.5 rounded-full border-2 border-ink px-1.5 text-[17px] leading-5 font-bold before:absolute before:-inset-2 before:content-['']",
                taken ? "bg-surface text-muted-foreground" : "bg-surface",
              )}
              style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            >
              {taken && <CheckIcon className="size-4" strokeWidth={3} aria-hidden />}
              {spot.number}
            </button>
          );
        })}
      </div>
      <figcaption className="text-center text-[13px] text-muted-foreground">{label}</figcaption>
    </figure>
  );
}
