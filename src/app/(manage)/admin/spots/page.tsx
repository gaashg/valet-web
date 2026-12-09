// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CalendarIcon, FileUpIcon, PlusIcon, SquareParkingIcon } from "lucide-react";
import { useState } from "react";

import { ImportSheet } from "@/components/admin/import-sheet";
import { SpotBookingsSheet } from "@/components/admin/spot-bookings-sheet";
import { SpotSheet } from "@/components/admin/spot-sheet";
import { EmptyState } from "@/components/empty-state";
import { ScreenTitle } from "@/components/manage-shell";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { api, run, type Schemas } from "@/lib/api/client";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Spot = Schemas["AdminSpotOut"];

const loadPage = async () => {
  const [spots, members] = await Promise.all([run(api.GET("/api/admin/spots")), run(api.GET("/api/admin/members"))]);
  if (!spots.ok) return spots;
  if (!members.ok) return members;
  return { ok: true as const, data: { spots: spots.data, members: members.data } };
};

/** Floor and entrance, as one short line. */
function whereLine(spot: Spot): string {
  return [spot.floor && he.admin.spots.floor(spot.floor), spot.entrance && he.admin.spots.entrance(spot.entrance)]
    .filter(Boolean)
    .join(" · ");
}

// Design 7.2: the building's spots and who lives in each.
export default function SpotsPage() {
  const { state, reload } = useLoad(loadPage);
  // "new" opens an empty form, a spot opens it for editing, "import" opens the list
  // import, and { bookings } the spot's bookings of one day (open issue 22).
  const [open, setOpen] = useState<Spot | "new" | "import" | { bookings: Spot } | null>(null);

  function done(message: string) {
    setOpen(null);
    toast(message);
    reload();
  }

  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  const { spots, members } = state.data;

  return (
    <>
      <ScreenTitle
        action={
          <Button onClick={() => setOpen("new")}>
            <PlusIcon strokeWidth={2.6} aria-hidden />
            {he.admin.spots.add}
          </Button>
        }
      >
        {he.admin.spots.title}
      </ScreenTitle>
      <Button variant="surface" onClick={() => setOpen("import")}>
        <FileUpIcon strokeWidth={2.6} aria-hidden />
        {he.admin.spots.import}
      </Button>

      {spots.length === 0 ? (
        <EmptyState Icon={SquareParkingIcon} body={he.admin.spots.empty} />
      ) : (
        <ul className="flex flex-col gap-3">
          {spots.map((spot) => {
            const where = whereLine(spot);
            return (
              <li key={spot.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(spot)}
                  className={cn(
                    "flex min-w-0 flex-1 flex-col gap-1 rounded-card border-ink p-4 text-start shadow-hard-md active:translate-y-[3px] active:shadow-none",
                    spot.is_active ? "bg-surface" : "bg-chip",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-[19px] font-bold">{he.spot(spot.number)}</span>
                    {!spot.is_active && (
                      <span className="rounded-full border-2 border-ink px-2 text-[12px] font-semibold">
                        {he.admin.spots.inactive}
                      </span>
                    )}
                  </span>
                  {where && <span className="text-[13px] text-muted-foreground">{where}</span>}
                  <span className="text-[15px]">
                    {spot.residents.length > 0
                      ? spot.residents.map((r) => r.full_name ?? he.admin.members.noName).join(", ")
                      : he.admin.spots.noResidents}
                  </span>
                </button>
                <Button
                  variant="surface"
                  className="h-auto flex-col gap-1 px-3 text-[13px] flat:border-2"
                  aria-label={he.admin.spots.bookingsOf(spot.number)}
                  onClick={() => setOpen({ bookings: spot })}
                >
                  <CalendarIcon className="size-5" strokeWidth={2.6} aria-hidden />
                  {he.admin.spots.bookings}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        {open === "import" ? (
          <ImportSheet onApplied={done} />
        ) : typeof open === "object" && open !== null && "bookings" in open ? (
          <SpotBookingsSheet spot={open.bookings} />
        ) : open !== null ? (
          <SpotSheet
            key={open === "new" ? "new" : open.id}
            spot={open === "new" ? null : open}
            members={members}
            onSaved={done}
            onCreated={reload}
          />
        ) : null}
      </Sheet>
    </>
  );
}
