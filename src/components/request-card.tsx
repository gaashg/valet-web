// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CalendarIcon, CheckIcon, ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { OfferSheet } from "@/components/offer-sheet";
import { Perforation } from "@/components/ticket";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { periodLabel } from "@/lib/bookings";
import { whenLabel } from "@/lib/notifications";
import { cardAt, countWord, requestTitle, type ParkingRequest } from "@/lib/requests";
import { HOME_REFRESH_MS, useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

const loadRequests = () => run(api.GET("/api/requests"));

/**
 * Home's request card (design 12.5.1 item 3, docs/mockups/home-toy-v3.html): one open
 * request that reached this resident at a time, nearest first. "לבקשה הבאה" shows
 * only when there is more than one. Nothing shows while loading, after a failure,
 * or on a day the resident chose "לא לקבל בקשות היום".
 */
export function RequestCard() {
  const now = useNow();
  const { state, reload } = useLoad(loadRequests, { refresh: HOME_REFRESH_MS });
  const [index, setIndex] = useState(0);
  const [offering, setOffering] = useState<ParkingRequest | null>(null);

  if (state.status !== "ready" || state.data.muted_today) return null;
  const incoming = state.data.incoming;
  const current = cardAt(incoming, index);
  if (!current) return null;
  const { item, position } = current;
  const total = incoming.length;

  return (
    <section
      aria-label={he.requests.cardLabel(countWord(position + 1), total)}
      className="flex flex-col rounded-card border-ink bg-surface shadow-hard-lg meter:overflow-hidden"
    >
      <div className="flex flex-col gap-2 px-4 pt-2.5 ticket:pb-3.5 meter:pt-0">
        {/* The meter's header is a blue band across the card. */}
        <div className="flex items-center justify-between text-[13px] text-muted-foreground meter:-mx-4 meter:mb-1 meter:min-h-[38px] meter:bg-secondary meter:px-4 meter:font-bold meter:text-secondary-foreground">
          <span>{he.requests.fromBuilding}</span>
          {total > 1 && (
            <Link
              href="/requests"
              // The 70s link is its deep rust, as in the mockup: brown would read as plain text.
              className="inline-flex min-h-12 items-center gap-0.5 font-semibold text-secondary no-underline seventies:font-extrabold seventies:text-danger meter:font-bold meter:text-secondary-foreground"
            >
              {he.requests.more(total - 1)}
              <ChevronLeftIcon className="size-3.5" strokeWidth={2.8} aria-hidden />
            </Link>
          )}
        </div>
        <Link
          href={`/requests/${item.id}`}
          className="font-heading text-[20px] leading-[1.35] font-semibold text-foreground no-underline ticket:text-[23px] ticket:leading-[1.3] seventies:font-extrabold seventies:tracking-[-0.3px] meter:text-[25px] meter:leading-[1.2] meter:font-extrabold"
        >
          {requestTitle(item)}
        </Link>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full border-2 border-ink bg-chip px-3 text-[13px] font-semibold ticket:h-7 ticket:border-0 ticket:px-2.5 ticket:font-bold seventies:h-7 seventies:border-0 seventies:font-bold meter:h-7 meter:border-0 meter:px-2.5 meter:font-bold meter:text-secondary">
            <CalendarIcon className="size-3.5" strokeWidth={2.4} aria-hidden />
            {periodLabel(item.start, item.end, now)}
          </span>
          <span className="text-[12px] text-muted-foreground">{whenLabel(item.created_at, now)}</span>
        </div>
      </div>
      <Perforation />
      <div className="flex gap-2.5 px-4 pt-3.5 pb-4 ticket:gap-2 seventies:gap-2 seventies:pt-3 meter:gap-2 meter:pt-3">
        <Button
          variant="secondary"
          className={cn("gap-1.5 px-3 ticket:rounded-full meter:rounded-full meter:font-bold", total > 1 ? "flex-[3]" : "flex-1")}
          onClick={() => setOffering(item)}
        >
          <CheckIcon className="size-4" strokeWidth={2.8} aria-hidden />
          {he.requests.offer}
        </Button>
        {total > 1 && (
          <Button variant="surface" className="flex-[2] gap-1 px-3 ticket:rounded-full meter:rounded-full meter:font-bold" onClick={() => setIndex(position + 1)}>
            {he.requests.next}
            <ChevronLeftIcon className="size-3.5" strokeWidth={2.8} aria-hidden />
          </Button>
        )}
      </div>
      <OfferSheet
        request={offering}
        onClose={() => setOffering(null)}
        onDone={() => {
          setOffering(null);
          reload();
        }}
      />
    </section>
  );
}
