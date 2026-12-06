// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CheckIcon } from "lucide-react";
import { useState } from "react";

import { ChipRadioGroup } from "@/components/choice-chip";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { randomKey } from "@/lib/api/attempt";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { periodLabel, placeOf } from "@/lib/bookings";
import { useOnline } from "@/lib/online";
import type { ParkingRequest } from "@/lib/requests";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

// Codes that mean "your spot can't take it any more", shown as one plain line.
const SPOT_GONE = new Set(["SPOT_TAKEN", "SPOT_INACTIVE", "NOT_YOUR_SPOT", "OUTSIDE_AVAILABILITY"]);

/**
 * "החנייה שלי פנויה" (design 7.9 items 9-10): a confirmation, then one call that
 * publishes the time on the spot and books it for the requester. Nothing is booked
 * from a notification without this step.
 *
 * onDone gets the updated request, or null when it should be loaded again (it was
 * filled meanwhile, or the spot is no longer free).
 */
export function OfferSheet({
  request,
  onClose,
  onDone,
}: {
  request: ParkingRequest | null;
  onClose: () => void;
  onDone: (request: ParkingRequest | null) => void;
}) {
  return (
    <Sheet open={request !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        {request && <OfferFlow key={request.id} request={request} onClose={onClose} onDone={onDone} />}
      </SheetContent>
    </Sheet>
  );
}

function OfferFlow({
  request,
  onClose,
  onDone,
}: {
  request: ParkingRequest;
  onClose: () => void;
  onDone: (request: ParkingRequest | null) => void;
}) {
  const online = useOnline();
  const now = useNow();
  const [spotId, setSpotId] = useState<string | null>(request.my_spots[0]?.spot_id ?? null);
  const [busy, setBusy] = useState(false);
  // One offer per sheet: a retry after a lost answer, even with another spot picked,
  // answers with the first offer and gives no second spot (CR-4).
  const [key] = useState(randomKey);
  const when = periodLabel(request.start, request.end, now);
  const several = request.my_spots.length > 1;
  const spot = request.my_spots.find((s) => s.spot_id === spotId) ?? null;

  async function offer() {
    if (!spot) return;
    setBusy(true);
    const answer = await run(
      api.POST("/api/requests/{request_id}/offer", {
        params: { path: { request_id: request.id }, header: { "idempotency-key": key } },
        body: { spot_id: spot.spot_id },
      }),
    );
    setBusy(false);
    if (answer.ok) {
      toast(he.requests.offered(spot.number, request.name));
      onDone(answer.data);
    } else if (answer.code === "REQUEST_CLOSED") {
      toast(he.requests.sorted);
      onDone(null);
    } else if (SPOT_GONE.has(answer.code)) {
      toast(he.requests.noSpot, { tone: "error" });
      onDone(null);
    } else {
      toast(messageFor(answer.code), { tone: "error" });
    }
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle className="text-[19px] leading-snug">{he.requests.offerTitle}</SheetTitle>
        <SheetDescription>
          {several || !spot
            ? he.requests.pickSpotHelp(when, request.name)
            : he.requests.offerQuestion(spot.number, when, request.name)}
        </SheetDescription>
      </SheetHeader>
      {several && (
        <ChipRadioGroup
          label={he.requests.pickSpot}
          options={request.my_spots.map((s) => ({
            value: s.spot_id,
            label: [he.spot(s.number), placeOf(s)].filter(Boolean).join(" · "),
          }))}
          value={spotId}
          onChange={setSpotId}
        />
      )}
      <SheetFooter>
        <Button variant="free" size="lg" disabled={busy || !online || !spot} onClick={offer}>
          <CheckIcon strokeWidth={2.8} aria-hidden />
          {he.requests.offerConfirm}
        </Button>
        <Button variant="surface" disabled={busy} onClick={onClose}>
          {he.common.cancel}
        </Button>
      </SheetFooter>
    </>
  );
}
