// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CopyIcon, LinkIcon, Share2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { periodLabel } from "@/lib/bookings";
import {
  copyText,
  forgetLinkToken,
  inviteText,
  keepLinkToken,
  linkPlan,
  linkUrl,
  reminderText,
  shareText,
  type ShareOutcome,
} from "@/lib/guests";
import { formatTime } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

/** The fields of a booking the share sheet needs. Both a new booking and a listed one have them. */
export type Shareable = {
  id: string;
  number: string;
  start: string;
  end: string;
  guest_pass_id?: string | null;
  guest_claimed_at?: string | null;
};

type Link = { passId: string; token: string };
type NewPass = Schemas["NewPassOut"];

// One request per set of bookings, so a sheet that mounts twice (React's development
// check) doesn't make two links, one of which replaces the other.
const creating = new Map<string, Promise<ApiResult<NewPass>>>();

function createLink(bookingIds: string[]): Promise<ApiResult<NewPass>> {
  const key = [...bookingIds].sort().join(",");
  let pending = creating.get(key);
  if (!pending) {
    pending = run(api.POST("/api/guest-passes", { body: { booking_ids: bookingIds } })).then((answer) => {
      if (answer.ok) keepLinkToken(answer.data.id, answer.data.token, answer.data.expires_at);
      return answer;
    });
    pending.finally(() => creating.delete(key));
    creating.set(key, pending);
  }
  return pending;
}

function report(outcome: ShareOutcome) {
  if (outcome === "copied") toast(he.guests.copied);
  else if (outcome === "failed") toast(he.guests.shareFailed, { tone: "error" });
}

/** Screen 19: share a guest link, or remind the guest, in a bottom sheet. */
export function ShareSheet({
  bookings,
  mode = "invite",
  onClose,
  onChanged,
}: {
  bookings: Shareable[] | null;
  mode?: "invite" | "remind";
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <Sheet open={bookings !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        {bookings && <SharePanel bookings={bookings} mode={mode} onDone={onClose} onChanged={onChanged} />}
      </SheetContent>
    </Sheet>
  );
}

/** The sheet's content, also shown in place inside the booking sheet. */
export function SharePanel({
  bookings,
  mode = "invite",
  onDone,
  onChanged,
}: {
  bookings: Shareable[];
  mode?: "invite" | "remind";
  onDone: () => void;
  onChanged: () => void;
}) {
  const now = useNow();
  const [plan] = useState(() => linkPlan(bookings));
  const [link, setLink] = useState<Link | null>(plan.kind === "reuse" ? plan : null);
  const [making, setMaking] = useState(mode === "invite" && plan.kind === "create");
  const [error, setError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<"ask" | "busy" | null>(null);
  // The bookings this link covers, as the sheet opened; the parent may reload them.
  const [ids] = useState(() => bookings.map((b) => b.id));
  const idsKey = ids.join(",");
  // The parent may pass a new function on every render; the link must be made once.
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  }, [onChanged]);

  // A booking without a link gets one as the sheet opens, so "לשתף" can open the
  // share menu straight from the tap (browsers allow it only then).
  useEffect(() => {
    if (mode !== "invite" || plan.kind !== "create") return;
    let cancelled = false;
    createLink(idsKey.split(",")).then((answer) => {
      if (cancelled) return;
      setMaking(false);
      if (answer.ok) {
        setLink({ passId: answer.data.id, token: answer.data.token });
        changed.current();
      } else setError(messageFor(answer.code));
    });
    return () => {
      cancelled = true;
    };
  }, [mode, plan.kind, idsKey]);

  async function makeNew() {
    setMaking(true);
    setError(null);
    const answer = await createLink(ids);
    setMaking(false);
    if (answer.ok) {
      setLink({ passId: answer.data.id, token: answer.data.token });
      onChanged();
    } else setError(messageFor(answer.code));
  }

  const passId = link?.passId ?? (new Set(bookings.map((b) => b.guest_pass_id)).size === 1 ? bookings[0]!.guest_pass_id : null);

  async function revoke() {
    if (!passId) return;
    setRevoking("busy");
    const answer = await run(api.DELETE("/api/guest-passes/{pass_id}", { params: { path: { pass_id: passId } } }));
    setRevoking(null);
    if (answer.ok) {
      forgetLinkToken(passId);
      toast(he.guests.revoked);
      onChanged();
      onDone();
    } else toast(messageFor(answer.code), { tone: "error" });
  }

  const url = link ? linkUrl(link.token) : null;
  const lastEnd = bookings.map((b) => b.end).sort()[bookings.length - 1]!;
  const spots = bookings.length === 1 ? he.guests.oneSpot(bookings[0]!.number) : he.guests.manySpots(bookings.map((b) => b.number).join(", "));
  const message =
    mode === "remind"
      ? url
        ? reminderText(bookings, url)
        : he.guests.reminderNoLink(spots, formatTime(lastEnd))
      : url
        ? inviteText(bookings, url, now)
        : null;

  if (revoking) {
    return (
      <>
        <SheetHeader>
          <SheetTitle className="text-[19px] leading-snug">{he.guests.revokeQuestion}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-3">
          <Button variant="urgent" size="lg" disabled={revoking === "busy"} onClick={revoke} needsNetwork>
            {he.guests.revokeConfirm}
          </Button>
          <Button variant="surface" disabled={revoking === "busy"} onClick={() => setRevoking(null)}>
            {he.common.cancel}
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{mode === "remind" ? he.guests.remindTitle : he.guests.shareTitle}</SheetTitle>
        <SheetDescription>{mode === "remind" ? spots : he.guests.shareHelp}</SheetDescription>
      </SheetHeader>

      <ul className="flex flex-col gap-2">
        {bookings.map((booking) => (
          <li key={booking.id} className="flex flex-col gap-0.5 rounded-small border-ink bg-surface p-3">
            <span className="text-[17px] font-bold">{he.spot(booking.number)}</span>
            <span className="text-[14px]">{periodLabel(booking.start, booking.end, now)}</span>
            {booking.guest_claimed_at && (
              <span className="text-[14px] text-muted-foreground">
                {he.guests.claimedAt(formatTime(booking.guest_claimed_at))}
              </span>
            )}
          </li>
        ))}
      </ul>

      {error && <Notice tone="error">{error}</Notice>}

      {mode === "invite" && plan.kind === "replace" && !link && (
        <>
          <Notice>{he.guests.replaceHelp}</Notice>
          <Button size="lg" disabled={making} onClick={makeNew} needsNetwork>
            <LinkIcon strokeWidth={2.6} aria-hidden />
            {making ? he.common.loading : he.guests.newLink}
          </Button>
        </>
      )}

      {mode === "remind" && !url && <Notice>{he.guests.remindNoLinkHelp}</Notice>}

      {making && plan.kind === "create" && <p className="text-[15px]">{he.common.loading}</p>}

      {message && (
        <>
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-semibold text-muted-foreground">{he.guests.message}</span>
            <p className="rounded-small border-ink bg-chip p-3 text-[15px] whitespace-pre-line [overflow-wrap:anywhere] select-all">
              {message}
            </p>
          </div>
          <Button size="lg" onClick={async () => report(await shareText(message))}>
            <Share2Icon strokeWidth={2.6} aria-hidden />
            {mode === "remind" ? he.guests.remindButton : he.guests.shareButton}
          </Button>
          {url && (
            <Button variant="surface" onClick={async () => report(await copyText(url))}>
              <CopyIcon strokeWidth={2.6} aria-hidden />
              {he.guests.copyLink}
            </Button>
          )}
        </>
      )}

      {mode === "invite" && passId && (
        <Button variant="link" onClick={() => setRevoking("ask")}>
          {he.guests.revoke}
        </Button>
      )}
    </>
  );
}
