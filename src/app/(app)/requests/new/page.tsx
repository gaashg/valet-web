// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { MegaphoneIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { useCurrentMe } from "@/components/app-shell";
import { ChoiceChip } from "@/components/choice-chip";
import { Notice } from "@/components/notice";
import { PeriodFields, QuantityPicker, usePeriod } from "@/components/period-fields";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { createAttempts } from "@/lib/api/attempt";
import { api, NETWORK_ERROR, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { periodLabel, SEARCH_WINDOW_MINUTES } from "@/lib/bookings";
import { limitsOf, quantityMax, windowMinutes } from "@/lib/limits";
import { useOnline } from "@/lib/online";
import { draftFromSearch, MAX_QUANTITY, NOTE_LENGTH } from "@/lib/requests";
import { chosenDate, lastDate, periodProblem, requestPeriod } from "@/lib/period";
import { isLocalTime, localPeriod } from "@/lib/time";
import { he } from "@/strings/he";

type Hit = Schemas["SearchSpotOut"];
/** Spots free for the whole time, found when the form was sent: book these first. */
type FreeFirst = { start: string; end: string; spots: Hit[] };

// A request to the building (design 7.9, screen 12). Search runs first: whatever is
// free is booked now, and only the rest goes out as a request.
export default function NewRequestPage() {
  const router = useRouter();
  const online = useOnline();
  const me = useCurrentMe();
  const limits = limitsOf(me);
  const building = me.memberships.find((m) => m.status === "active")?.building_name;
  const maxQuantity = quantityMax(MAX_QUANTITY, limits);
  // Search's link fills the form when it opens. No link leads here from this form.
  const params = useSearchParams();
  const [draft] = useState(() => draftFromSearch(`?${params}`));
  const minutes = windowMinutes(SEARCH_WINDOW_MINUTES, limits);
  const { now, today, value: when, change: setWhen } = usePeriod((at) => requestPeriod(at, draft, minutes));
  const [quantity, setQuantity] = useState(() => Math.min(draft.quantity ?? 1, maxQuantity));
  const [note, setNote] = useState("");
  const [forGuests, setForGuests] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Search and the request disagreed twice about free spots: send the person to search.
  const [toSearch, setToSearch] = useState(false);
  const [freeFirst, setFreeFirst] = useState<FreeFirst | null>(null);
  // A retry after a lost answer repeats the attempt: no second booking, and nobody asked twice (CR-4).
  const [bookingKey] = useState(() => createAttempts());
  const [requestKey] = useState(() => createAttempts());

  const date = chosenDate(when, today);
  const period =
    date && isLocalTime(when.from) && isLocalTime(when.to) ? localPeriod(date, when.from, when.to) : null;
  // Checked as the fields change, and shown on them; a request must also start ahead.
  const problem = periodProblem(when, today, now, limits, true);

  function change(next: () => void) {
    next();
    setFreeFirst(null);
    setError(null);
    setToSearch(false);
  }

  /**
   * Send the request. If a spot was published meanwhile, search once more; if search
   * and the request disagree again, say so rather than ask again forever (CR-17).
   */
  async function sendRequest(start: string, end: string, count: number, retried = false): Promise<boolean> {
    const answer = await run(
      api.POST("/api/requests", {
        params: { header: { "idempotency-key": requestKey({ start, end, count }) } },
        body: { start, end, quantity: count, note: note.trim() || null, for_guests: forGuests },
      }),
    );
    if (answer.ok) {
      toast(answer.data.quantity < count ? he.requests.sentCapped(answer.data.quantity) : he.requests.sent);
      router.replace(`/requests/${answer.data.id}`);
      return true;
    }
    if (answer.code === "SPOTS_AVAILABLE" && !retried) {
      await check(true);
      return false;
    }
    setError(messageFor(answer.code));
    setToSearch(answer.code === "SPOTS_AVAILABLE");
    return false;
  }

  /** Search the period; ask right away if nothing is free, or offer the free spots first. */
  async function check(retried = false) {
    if (!period) return setError(he.common.required);
    const answer = await run(
      api.GET("/api/search", { params: { query: { start: period.start.toISOString(), end: period.end.toISOString() } } }),
    );
    if (!answer.ok) return setError(messageFor(answer.code));
    const full = answer.data.spots.filter((spot) => spot.full);
    if (full.length === 0) {
      await sendRequest(answer.data.start, answer.data.end, quantity, retried);
      return;
    }
    setFreeFirst({ start: answer.data.start, end: answer.data.end, spots: full.slice(0, quantity) });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (problem) {
      // The message is on the field: take the person there.
      event.currentTarget.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    setToSearch(false);
    await check();
    setBusy(false);
  }

  /** Book the free spots; then, if that wasn't enough, ask for the rest. */
  async function bookFirst(plan: FreeFirst) {
    setBusy(true);
    setError(null);
    const answer = await run(
      api.POST("/api/bookings", {
        params: { header: { "idempotency-key": bookingKey(plan) } },
        body: {
          start: plan.start,
          end: plan.end,
          quantity: plan.spots.length,
          spot_ids: plan.spots.map((spot) => spot.spot_id),
          for_guest: forGuests,
        },
      }),
    );
    if (!answer.ok) {
      setBusy(false);
      // Lost on the way back, it may have booked: keep the plan, so the retry repeats it.
      if (answer.code !== NETWORK_ERROR) setFreeFirst(null);
      return setError(messageFor(answer.code));
    }
    const booked = answer.data.bookings.length;
    const limited = answer.data.limited;
    toast(limited ? he.book.limited(booked, quantity) : he.requests.booked(booked));
    const missing = quantity - booked;
    if (missing <= 0 || limited) {
      // All booked, or the limit on open bookings is reached: nothing more to ask for.
      router.push("/history");
      return;
    }
    const sent = await sendRequest(plan.start, plan.end, missing);
    setBusy(false);
    // The bookings stand either way; the form stays for another try at the rest.
    if (!sent) {
      setQuantity(missing);
      setFreeFirst(null);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <h1 className="text-[24px] leading-tight font-bold">
        {building ? he.requests.newHeading(building) : he.requests.newTitle}
      </h1>
      <p className="text-[15px] text-muted-foreground">{he.requests.newHelp}</p>

      <section className="flex flex-col gap-3.5 rounded-card border-ink bg-surface p-4 shadow-hard-md">
        <PeriodFields
          today={today}
          lastDate={lastDate(now, limits)}
          value={when}
          problem={problem}
          onChange={(value) => change(() => setWhen(value))}
        />
        <QuantityPicker value={quantity} max={maxQuantity} onChange={(value) => change(() => setQuantity(value))} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="request-note">{he.requests.noteField}</Label>
          <Textarea
            id="request-note"
            aria-describedby="request-note-hint"
            maxLength={NOTE_LENGTH}
            rows={2}
            className="min-h-16"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <p id="request-note-hint" className="text-[13px] text-muted-foreground">
            {he.requests.noteHint} ({note.length}/{NOTE_LENGTH})
          </p>
        </div>
        <div>
          <ChoiceChip selected={forGuests} onToggle={() => setForGuests(!forGuests)}>
            {he.requests.forGuests}
          </ChoiceChip>
        </div>
      </section>

      {error && <Notice tone="error">{error}</Notice>}
      {toSearch && (
        <Button asChild variant="surface" size="lg" className="gap-2.5">
          <Link href="/search">
            <SearchIcon className="size-6" strokeWidth={2.6} aria-hidden />
            {he.requests.toSearch}
          </Link>
        </Button>
      )}

      {freeFirst ? (
        <section className="flex flex-col gap-3 rounded-card border-ink bg-chip p-4 shadow-hard-md">
          <p className="text-[16px] font-semibold">{he.requests.freeNow(freeFirst.spots.length)}</p>
          <p className="text-[15px]">
            {freeFirst.spots.length >= quantity ? he.requests.bookInstead : he.requests.bookAndAsk}
          </p>
          <p className="text-[14px] text-muted-foreground">{periodLabel(freeFirst.start, freeFirst.end, now)}</p>
          <Button variant="free" size="lg" disabled={busy || !online} onClick={() => bookFirst(freeFirst)}>
            {freeFirst.spots.length >= quantity
              ? he.requests.bookOnly(quantity)
              : he.requests.bookThenAsk(quantity - freeFirst.spots.length)}
          </Button>
          <Button variant="surface" disabled={busy} onClick={() => setFreeFirst(null)}>
            {he.requests.back}
          </Button>
        </section>
      ) : (
        <Button type="submit" variant="secondary" size="lg" className="gap-2.5" disabled={busy || !online || !period}>
          <MegaphoneIcon className="size-6" strokeWidth={2.6} aria-hidden />
          {he.requests.send}
        </Button>
      )}
    </form>
  );
}
