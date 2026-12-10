// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useEffect, useState } from "react";

import { Notice } from "@/components/notice";
import { Skeleton } from "@/components/states";
import { api, run, type Schemas } from "@/lib/api/client";
import { type Point, polygonCenter, svgPoints } from "@/lib/admin";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

// openapi-fetch's response types turn the polygon's [x, y] pairs into number[] (as on the guest page).
type PlanSpot = Omit<Schemas["PlanSpotOut"], "polygon"> & { polygon: number[][] };
type Plan = Omit<Schemas["PlanOut"], "spots"> & { spots: PlanSpot[] };

/**
 * The floor plan with the booked spots filled in and numbered, on the booking
 * confirmation (design 7.6 item 5). Other spots are outlines only. Nothing shows when
 * the spots aren't marked on a plan, or the plan didn't load: the spot and floor are
 * written above it anyway.
 */
export function BookedPlans({ bookingIds }: { bookingIds: string[] }) {
  const key = bookingIds.join(",");
  const [loaded, setLoaded] = useState<{ key: string; plans: Plan[] } | null>(null);

  useEffect(() => {
    let live = true;
    void run(api.GET("/api/bookings/plans", { params: { query: { booking_id: key.split(",") } } })).then(
      (answer) => {
        if (live) setLoaded({ key, plans: answer.ok ? answer.data : [] });
      },
    );
    return () => {
      live = false;
    };
  }, [key]);

  if (loaded?.key !== key) {
    return (
      <div aria-busy="true">
        <span className="sr-only">{he.common.loading}</span>
        <Skeleton className="h-40" />
      </div>
    );
  }
  return loaded.plans.map((plan) => <BookedPlan key={plan.floor} plan={plan} />);
}

function BookedPlan({ plan }: { plan: Plan }) {
  const marked = plan.spots.filter((s) => s.booking_id && s.number);
  const numbers = marked.map((s) => s.number!);
  const floor = he.place.floor(plan.floor);
  const alt = numbers.length === 1 ? he.book.planAltOne(floor, numbers[0]!) : he.book.planAlt(floor, numbers.join(", "));
  const ratio = plan.width / plan.height;

  if (!plan.image_url) return <Notice>{he.book.planNotLoaded}</Notice>;

  return (
    <figure className="flex flex-col gap-1">
      {/* Image coordinates run left to right whatever the text direction. */}
      <div
        dir="ltr"
        className="relative mx-auto overflow-hidden rounded-small border-ink bg-surface"
        style={{ aspectRatio: `${plan.width} / ${plan.height}`, width: `min(100%, calc(35dvh * ${ratio}))` }}
      >
        {/* A signed URL from storage; next/image would need the storage host configured. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={plan.image_url} alt={alt} className="absolute inset-0 size-full select-none" draggable={false} />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          {plan.spots.map((mark, index) => (
            <polygon
              key={mark.booking_id ?? `other-${index}`}
              points={svgPoints(mark.polygon as Point[])}
              vectorEffect="non-scaling-stroke"
              className={cn(
                mark.booking_id ? "fill-primary/70 stroke-ink stroke-[3]" : "fill-none stroke-ink/50 stroke-1",
              )}
            />
          ))}
        </svg>
        {marked.map((mark) => {
          const [x, y] = polygonCenter(mark.polygon as Point[]);
          return (
            <span
              key={mark.booking_id}
              aria-hidden
              className="absolute flex min-h-8 min-w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-surface px-1.5 text-[17px] leading-5 font-bold"
              style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            >
              {mark.number}
            </span>
          );
        })}
      </div>
      <figcaption className="text-center text-[13px] text-muted-foreground">{he.guests.planOf(floor)}</figcaption>
    </figure>
  );
}
