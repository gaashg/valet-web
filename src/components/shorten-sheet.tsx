// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useState } from "react";

import { ChipRadioGroup } from "@/components/choice-chip";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { dayLabel, periodLabel } from "@/lib/bookings";
import { cutParts, type FreeTime } from "@/lib/owner";
import { addDays, formatTime, isLocalTime, localDate, type LocalDate, zonedInstant } from "@/lib/time";
import { he } from "@/strings/he";

/**
 * "לקצר" (design 7.5.5, web CR-33 row 5): a later start or an earlier end for free time.
 * The parts cut off are withdrawn; one with a booking asks for a reason, as withdrawing
 * does. A start that has passed stays.
 */
export function ShortenSheet({
  freeTime,
  now,
  busy,
  onClose,
  onShorten,
}: {
  freeTime: FreeTime | null;
  now: Date;
  busy: boolean;
  onClose: () => void;
  /** Withdraws the parts; a message when it failed. */
  onShorten: (parts: FreeTime[]) => Promise<string | undefined>;
}) {
  return (
    <Sheet open={freeTime !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        {freeTime && (
          <ShortenForm key={freeTime.start} freeTime={freeTime} now={now} busy={busy} onClose={onClose} onShorten={onShorten} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function ShortenForm({
  freeTime,
  now,
  busy,
  onClose,
  onShorten,
}: {
  freeTime: FreeTime;
  now: Date;
  busy: boolean;
  onClose: () => void;
  onShorten: (parts: FreeTime[]) => Promise<string | undefined>;
}) {
  const started = new Date(freeTime.start) <= now;
  const days = daysOf(freeTime);
  const today = localDate(now);
  const [startDay, setStartDay] = useState(localDate(freeTime.start));
  const [startTime, setStartTime] = useState(formatTime(freeTime.start));
  const [endDay, setEndDay] = useState(localDate(freeTime.end));
  const [endTime, setEndTime] = useState(formatTime(freeTime.end));
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if ((!started && !isLocalTime(startTime)) || !isLocalTime(endTime)) return setError(he.common.required);
    const start = started ? new Date(freeTime.start) : zonedInstant(startDay, startTime);
    const end = zonedInstant(endDay, endTime);
    const parts = cutParts(freeTime, start, end, now);
    if (parts === null) return setError(end <= start ? he.mySpot.shortenOrder : he.mySpot.shortenOutside);
    if (parts.length === 0) return onClose();
    setError(null);
    const failed = await onShorten(parts);
    if (failed) setError(failed);
  }

  const dayChips = (label: string, value: LocalDate, onChange: (day: LocalDate) => void) =>
    days.length > 1 && (
      <ChipRadioGroup<LocalDate>
        label={label}
        options={days.map((day) => ({ value: day, label: dayLabel(day, today) }))}
        value={value}
        onChange={onChange}
      />
    );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <SheetHeader>
        <SheetTitle>{he.mySpot.shortenTitle}</SheetTitle>
        <SheetDescription>{he.mySpot.shortenHint(periodLabel(freeTime.start, freeTime.end, now))}</SheetDescription>
      </SheetHeader>
      {started ? (
        <p className="text-[15px]">{he.mySpot.shortenStarted}</p>
      ) : (
        <>
          {dayChips(he.mySpot.startDay, startDay, setStartDay)}
          <Field
            label={he.mySpot.newStart}
            type="time"
            step={600}
            required
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
          />
        </>
      )}
      {dayChips(he.mySpot.endDay, endDay, setEndDay)}
      <Field
        label={he.mySpot.newEnd}
        type="time"
        step={600}
        required
        value={endTime}
        onChange={(event) => setEndTime(event.target.value)}
      />
      {error && <Notice tone="error">{error}</Notice>}
      <SheetFooter>
        <Button type="submit" size="lg" disabled={busy}>
          {he.mySpot.shorten}
        </Button>
        <Button type="button" variant="surface" disabled={busy} onClick={onClose}>
          {he.common.cancel}
        </Button>
      </SheetFooter>
    </form>
  );
}

/** The local days free time touches, first to last. */
function daysOf(freeTime: FreeTime): LocalDate[] {
  const last = localDate(freeTime.end);
  const days: LocalDate[] = [];
  for (let day = localDate(freeTime.start); day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}
