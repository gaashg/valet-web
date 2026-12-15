// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CalendarIcon, CheckIcon, InboxIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useCurrentMe } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { OfferSheet } from "@/components/offer-sheet";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { SwitchRow } from "@/components/switch-row";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { periodLabel } from "@/lib/bookings";
import { whenLabel } from "@/lib/notifications";
import { useOnline } from "@/lib/online";
import { myRequestTitle, progressText, requestTitle, type ParkingRequest } from "@/lib/requests";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

const loadRequests = () => run(api.GET("/api/requests"));

// Building requests (design 7.9, screen 24): "לא לקבל בקשות היום" on top, the
// caller's own open requests, then every open request that reached them,
// nearest first, each with "החנייה שלי פנויה".
export default function RequestsPage() {
  const me = useCurrentMe();
  const now = useNow();
  const online = useOnline();
  const { state, reload, set } = useLoad(loadRequests);
  const [offering, setOffering] = useState<ParkingRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const owner = me.memberships.some((m) => m.status === "active" && m.spots.length > 0);

  if (state.status === "loading") return <ScreenSkeleton />;
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  const { mine, incoming, muted_today } = state.data;

  async function mute(value: boolean) {
    setBusy(true);
    const answer = await run(api.PATCH("/api/profile/notifications", { body: { requests_muted_today: value } }));
    setBusy(false);
    if (!answer.ok) return toast(messageFor(answer.code), { tone: "error" });
    if (state.status === "ready") set({ ...state.data, muted_today: answer.data.requests_muted_today });
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[24px] leading-tight font-bold">{he.requests.title}</h1>
        <Button asChild variant="surface" className="gap-1.5 px-3.5">
          <Link href="/requests/new" className="no-underline">
            <PlusIcon className="size-4" strokeWidth={2.8} aria-hidden />
            {he.requests.newRequest}
          </Link>
        </Button>
      </div>

      {owner && (
        <section className="rounded-card border-ink bg-surface px-4 py-2 shadow-hard-md">
          <SwitchRow
            label={he.requests.mutedToday}
            help={he.requests.mutedTodayHelp}
            checked={muted_today}
            disabled={busy || !online}
            onChange={mute}
          />
        </section>
      )}

      {mine.length > 0 && (
        <section className="flex flex-col gap-2.5" aria-label={he.requests.mine}>
          <h2 className="text-[17px] font-bold">{he.requests.mine}</h2>
          {mine.map((request) => (
            <Link
              key={request.id}
              href={`/requests/${request.id}`}
              className="flex flex-col gap-2 rounded-card border-ink bg-surface px-4 py-3 text-foreground no-underline shadow-hard-md"
            >
              <span className="text-[18px] leading-snug font-semibold">{myRequestTitle(request)}</span>
              <span className="flex flex-wrap items-center gap-2.5">
                <PeriodChip request={request} now={now} />
                <span className="text-[14px] font-semibold">{progressText(request.found, request.quantity)}</span>
              </span>
            </Link>
          ))}
        </section>
      )}

      {owner && (
        <section className="flex flex-col gap-2.5" aria-label={he.requests.incoming}>
          <h2 className="text-[17px] font-bold">{he.requests.incoming}</h2>
          {incoming.length === 0 ? (
            <EmptyState Icon={InboxIcon} body={he.requests.incomingEmpty} />
          ) : (
            incoming.map((request) => (
              <article
                key={request.id}
                className="flex flex-col gap-2 rounded-card border-ink bg-surface px-4 pt-2.5 pb-4 shadow-hard-md"
              >
                <Link
                  href={`/requests/${request.id}`}
                  className="text-[18px] leading-snug font-semibold text-foreground no-underline"
                >
                  {requestTitle(request)}
                </Link>
                <span className="flex flex-wrap items-center gap-2.5">
                  <PeriodChip request={request} now={now} />
                  <span className="text-[12px] text-muted-foreground">{whenLabel(request.created_at, now)}</span>
                </span>
                {request.note && <p className="text-[15px]">{he.requests.note(request.note)}</p>}
                <Button variant="secondary" className="mt-1 gap-1.5" disabled={!online} onClick={() => setOffering(request)}>
                  <CheckIcon className="size-4" strokeWidth={2.8} aria-hidden />
                  {he.requests.offer}
                </Button>
              </article>
            ))
          )}
        </section>
      )}

      {!owner && mine.length === 0 && <EmptyState Icon={InboxIcon} body={he.requests.noneMine} />}

      <OfferSheet
        request={offering}
        onClose={() => setOffering(null)}
        onDone={() => {
          setOffering(null);
          reload();
        }}
      />
    </>
  );
}

function PeriodChip({ request, now }: { request: ParkingRequest; now: Date }) {
  return (
    <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full border-2 border-ink bg-chip px-3 text-[13px] font-semibold">
      <CalendarIcon className="size-3.5" strokeWidth={2.4} aria-hidden />
      {periodLabel(request.start, request.end, now)}
    </span>
  );
}
