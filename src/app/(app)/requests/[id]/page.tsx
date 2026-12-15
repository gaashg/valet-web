// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CalendarIcon, CheckIcon, MegaphoneIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { ConfirmSheet } from "@/components/confirm-sheet";
import { Notice } from "@/components/notice";
import { OfferSheet } from "@/components/offer-sheet";
import { ShareSheet, type Shareable } from "@/components/share-sheet";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { createAttempts } from "@/lib/api/attempt";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { isOpen, periodLabel, placeOf } from "@/lib/bookings";
import { whenLabel } from "@/lib/notifications";
import { useOnline } from "@/lib/online";
import {
  closedText,
  offerFromSearch,
  POLL_MS,
  progressText,
  myRequestTitle,
  requestTitle,
  type ParkingRequest,
  type RequestSpot,
} from "@/lib/requests";
import { useLink } from "@/lib/use-link";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

// One building request (design 7.9; screens 12 and 24). The requester follows the
// progress here, books spots published meanwhile, or cancels. Whoever it reached
// answers "החנייה שלי פנויה". The notification's button opens this page with
// ?do=offer, which opens the confirmation: nothing is booked without it.
/** The notification's button, as a new object per link. */
const offerLink = (search: string) => (offerFromSearch(search) ? { offer: true } : null);

export default function RequestPage() {
  const { id } = useParams<{ id: string }>();
  const load = useCallback(
    () => run(api.GET("/api/requests/{request_id}", { params: { path: { request_id: id } } })),
    [id],
  );
  const { state, reload, set } = useLoad(load);
  const [link] = useLink(offerLink);
  const open = state.status === "ready" && state.data.status === "open";

  // Offers arrive while the request is open.
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [open, reload]);

  if (state.status === "loading") return <ScreenSkeleton />;
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  return state.data.role === "requester" ? (
    <RequesterView request={state.data} onChange={set} />
  ) : (
    <RecipientView request={state.data} offerLink={link} onChange={set} reload={reload} />
  );
}

/** The requester sees their own request as theirs; an owner, as one from the building. */
function Header({ request, mine = false }: { request: ParkingRequest; mine?: boolean }) {
  const now = useNow();
  return (
    <section className="flex flex-col gap-2 rounded-card border-ink bg-surface px-4 pt-2.5 pb-4 shadow-hard-lg">
      <span className="text-[13px] text-muted-foreground">{mine ? he.requests.myRequest : he.requests.fromBuilding}</span>
      <h1 className="text-[22px] leading-[1.35] font-bold">{mine ? myRequestTitle(request) : requestTitle(request)}</h1>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full border-2 border-ink bg-chip px-3 text-[13px] font-semibold">
          <CalendarIcon className="size-3.5" strokeWidth={2.4} aria-hidden />
          {periodLabel(request.start, request.end, now)}
        </span>
        <span className="text-[12px] text-muted-foreground">{whenLabel(request.created_at, now)}</span>
      </div>
      {request.note && <p className="text-[15px]">{he.requests.note(request.note)}</p>}
    </section>
  );
}

/** On the green card (onFree), grey text falls below 4.5:1, so the place is in ink. */
function SpotLine({ spot, onFree = false }: { spot: RequestSpot; onFree?: boolean }) {
  const place = placeOf(spot);
  return (
    <span className="flex flex-col">
      <span className="text-[18px] font-bold">{he.spot(spot.number)}</span>
      {place && <span className={cn("text-[14px]", onFree ? "text-foreground" : "text-muted-foreground")}>{place}</span>}
    </span>
  );
}

const noop = () => {};

function RequesterView({ request, onChange }: { request: ParkingRequest; onChange: (r: ParkingRequest) => void }) {
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [sharing, setSharing] = useState<Shareable[] | null>(null);
  const [keyFor] = useState(() => createAttempts()); // CR-4
  const open = request.status === "open";
  const missing = Math.max(0, request.quantity - request.found);
  const toBook = request.published.slice(0, missing);

  async function bookPublished() {
    setBusy(true);
    const answer = await run(
      api.POST("/api/requests/{request_id}/book", {
        params: {
          path: { request_id: request.id },
          header: { "idempotency-key": keyFor({ request: request.id, spots: toBook.map((spot) => spot.spot_id) }) },
        },
        body: { spot_ids: toBook.map((spot) => spot.spot_id) },
      }),
    );
    setBusy(false);
    if (!answer.ok) return toast(messageFor(answer.code), { tone: "error" });
    toast(he.requests.booked(answer.data.found - request.found));
    onChange(answer.data);
  }

  // Design 7.10 item 17: the spots found for guests go straight to the share sheet.
  // My bookings list says which link each booking already has.
  async function share() {
    setBusy(true);
    const answer = await run(api.GET("/api/bookings"));
    setBusy(false);
    if (!answer.ok) return toast(messageFor(answer.code), { tone: "error" });
    const found = new Set(request.bookings.map((b) => b.booking_id));
    const mine = answer.data.bookings.filter((b) => found.has(b.id) && isOpen(b.status));
    if (mine.length === 0) return toast(messageFor("BOOKING_CLOSED"), { tone: "error" });
    setSharing(mine);
  }

  async function cancel() {
    setBusy(true);
    const answer = await run(
      api.POST("/api/requests/{request_id}/cancel", { params: { path: { request_id: request.id } } }),
    );
    setBusy(false);
    if (!answer.ok) return messageFor(answer.code); // the sheet shows it (CR-22)
    setCancelling(false);
    toast(he.requests.cancelled);
    onChange(answer.data);
  }

  return (
    <>
      <Header request={request} mine />

      {/* A closed request with nothing found says only how it ended (below): "not found yet"
          next to "cancelled" reads as two answers. */}
      {(open || request.found > 0) && (
        <section
          aria-label={he.requests.progressLabel}
          className="flex flex-col gap-1.5 rounded-card border-ink bg-surface px-4 py-3.5 shadow-hard-md"
        >
          <p className="text-[24px] leading-tight font-bold" aria-live="polite">
            {progressText(request.found, request.quantity)}
          </p>
          {open && <p className="text-[14px] text-muted-foreground">{he.requests.sentTo(request.sent_to)}</p>}
          {open && request.found === 0 && <p className="text-[14px] text-muted-foreground">{he.requests.waiting}</p>}
        </section>
      )}

      {!open && <Notice tone={request.status === "filled" ? "success" : "info"}>{closedText(request.status)}</Notice>}

      {request.bookings.length > 0 && (
        <section className="flex flex-col gap-2.5" aria-label={he.requests.found}>
          <h2 className="text-[17px] font-bold">{he.requests.found}</h2>
          {request.bookings.map((booking) => (
            <div
              key={booking.booking_id}
              className="flex items-center gap-3 rounded-card border-ink bg-free px-4 py-3 shadow-hard-md"
            >
              <CheckIcon className="size-5 shrink-0" strokeWidth={2.8} aria-hidden />
              <SpotLine spot={booking} onFree />
            </div>
          ))}
          {request.for_guests && (
            <Button disabled={busy || !online} onClick={share}>
              {he.guests.share}
            </Button>
          )}
          <Button asChild variant="surface">
            <Link href="/history" className="no-underline">
              {he.requests.toHistory}
            </Link>
          </Button>
          <ShareSheet bookings={sharing} onClose={() => setSharing(null)} onChanged={noop} />
        </section>
      )}

      {open && toBook.length > 0 && (
        <section className="flex flex-col gap-2.5 rounded-card border-ink bg-chip p-4 shadow-hard-md" aria-label={he.requests.published}>
          <h2 className="flex items-center gap-2 text-[17px] font-bold">
            <MegaphoneIcon className="size-5" strokeWidth={2.6} aria-hidden />
            {he.requests.published}
          </h2>
          <p className="text-[14px]">{he.requests.publishedHelp}</p>
          {toBook.map((spot) => (
            <SpotLine key={spot.spot_id} spot={spot} />
          ))}
          <Button variant="free" disabled={busy || !online} onClick={bookPublished}>
            {he.requests.bookPublished}
          </Button>
        </section>
      )}

      {open && (
        <Button variant="surface" disabled={busy || !online} onClick={() => setCancelling(true)}>
          {he.requests.cancel}
        </Button>
      )}

      <ConfirmSheet
        question={cancelling ? he.requests.cancelQuestion : null}
        confirmLabel={he.requests.cancelConfirm}
        busy={busy}
        onConfirm={cancel}
        onCancel={() => setCancelling(false)}
      />
    </>
  );
}

function RecipientView({
  request,
  offerLink,
  onChange,
  reload,
}: {
  request: ParkingRequest;
  offerLink: object | null;
  onChange: (r: ParkingRequest) => void;
  reload: () => void;
}) {
  const online = useOnline();
  // Each notification's "החנייה שלי פנויה" opens the confirmation right away (CR-19).
  const [offering, setOffering] = useState<ParkingRequest | null>(null);
  const [seenLink, setSeenLink] = useState<object | null>(null);
  if (offerLink !== seenLink) {
    setSeenLink(offerLink);
    if (offerLink && request.can_offer && !request.offered) setOffering(request);
  }

  return (
    <>
      <Header request={request} />

      {request.offered ? (
        <Notice tone="success">{he.requests.offeredBefore}</Notice>
      ) : request.status !== "open" ? (
        <Notice tone="success">{he.requests.sorted}</Notice>
      ) : request.can_offer ? (
        <Button variant="secondary" size="lg" className="gap-2.5" disabled={!online} onClick={() => setOffering(request)}>
          <CheckIcon className="size-6" strokeWidth={2.8} aria-hidden />
          {he.requests.offer}
        </Button>
      ) : (
        <Notice>{he.requests.noSpot}</Notice>
      )}

      <OfferSheet
        request={offering}
        onClose={() => setOffering(null)}
        onDone={(updated) => {
          setOffering(null);
          if (updated) onChange(updated);
          else reload();
        }}
      />
    </>
  );
}
