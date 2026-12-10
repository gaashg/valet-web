// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useId, useState } from "react";

import { ChipRadioGroup, radioKeys } from "@/components/choice-chip";
import { DayTimeline } from "@/components/day-timeline";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { ErrorState, Skeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { dayLabel, isOpen } from "@/lib/bookings";
import { useOnline } from "@/lib/online";
import { addedParts, type FreeTime, loadOwnerData, type OwnerData } from "@/lib/owner";
import {
  addDays,
  addMinutes,
  isLocalTime,
  localDate,
  localPeriod,
  minutesBetween,
  zonedInstant,
  zonedParts,
  type LocalDate,
} from "@/lib/time";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Availability = Schemas["AvailabilityOut"];
const TABS = ["now", "date", "recurring"] as const;
type Tab = (typeof TABS)[number];
type Period = { start: Date; end: Date };

// The shortest free time the server takes (WINDOW_TOO_SHORT).
const MIN_WINDOW_MINUTES = 30;
// Sunday first, as on an Israeli calendar; values are ISO weekdays.
const WEEK = [7, 1, 2, 3, 4, 5, 6] as const;

type Data = OwnerData;

/**
 * Screen 10 (design 12.5.4): publish free time now, on a date, or every
 * week. A bottom sheet, so "פנויה עד 18:00" takes three taps from home.
 */
export function PublishSheet({
  open,
  onOpenChange,
  spotId = null,
  onPublished,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  spotId?: string | null;
  onPublished?: (availability: Availability) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{he.publish.title}</SheetTitle>
        </SheetHeader>
        <PublishForm
          initialSpotId={spotId}
          onDone={(availability) => {
            onPublished?.(availability);
            onOpenChange(false);
          }}
          onUndone={(availability) => onPublished?.(availability)}
        />
      </SheetContent>
    </Sheet>
  );
}

/**
 * Takes back a publish: the new weekly rule, or the free time it added. A part someone
 * has booked since stays, with a message; withdrawing it asks for a reason on my spot.
 */
async function undoPublish(
  undo: { ruleId: string } | { parts: FreeTime[] },
  onUndone: (availability: Availability) => void,
) {
  if ("ruleId" in undo) {
    const answer = await run(
      api.DELETE("/api/availability/rules/{rule_id}", { params: { path: { rule_id: undo.ruleId } } }),
    );
    if (!answer.ok) return toast(messageFor(answer.code), { tone: "error" });
    onUndone(answer.data);
    return toast(he.mySpot.publishUndone);
  }
  let last: Availability | null = null;
  for (const part of undo.parts) {
    const answer = await run(
      api.DELETE("/api/availability", {
        params: { query: { spot_id: part.spotId, start: part.start, end: part.end } },
      }),
    );
    if (!answer.ok) {
      if (last) onUndone(last);
      const message = answer.code === "HAS_BOOKINGS" ? he.mySpot.publishBooked : messageFor(answer.code);
      return toast(message, { tone: "error" });
    }
    last = answer.data;
  }
  if (last) onUndone(last);
  toast(he.mySpot.publishUndone);
}

function PublishForm({
  initialSpotId,
  onDone,
  onUndone,
}: {
  initialSpotId: string | null;
  onDone: (availability: Availability) => void;
  onUndone: (availability: Availability) => void;
}) {
  const { state, reload } = useLoad(loadOwnerData, { refresh: "off" });
  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <span className="sr-only">{he.common.loading}</span>
        <Skeleton className="h-12" />
        <Skeleton className="h-24" />
      </div>
    );
  }
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  const spots = state.data.availability.spots.filter((s) => s.is_active);
  if (spots.length === 0) return <Notice>{he.mySpot.noSpot}</Notice>;
  return <Form data={state.data} initialSpotId={initialSpotId} onDone={onDone} onUndone={onUndone} />;
}

function Form({
  data,
  initialSpotId,
  onDone,
  onUndone,
}: {
  data: Data;
  initialSpotId: string | null;
  onDone: (a: Availability) => void;
  onUndone: (a: Availability) => void;
}) {
  const online = useOnline();
  const spots = data.availability.spots.filter((s) => s.is_active);
  // The clock moves while the sheet is open; a "now" window starts when it's sent (CR-20).
  const now = useNow();
  const today = localDate(now);
  const [spotId, setSpotId] = useState(
    spots.find((s) => s.spot_id === initialSpotId)?.spot_id ?? spots[0]!.spot_id,
  );
  const [tab, setTab] = useState<Tab>("now");
  const quick = quickEnds(now);
  const [chosenQuick, setQuickId] = useState<string>(quick[0]!.id);
  // A chip that has gone (the evening came) falls back to the first.
  const quickId = shownQuick(quick, chosenQuick);
  const [customEnd, setCustomEnd] = useState("");
  const [date, setDate] = useState<LocalDate>(addDays(today, 1));
  const [from, setFrom] = useState("08:00");
  const [to, setTo] = useState("18:00");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [validUntil, setValidUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const weekdaysId = useId();

  function pickTab(value: Tab) {
    setTab(value);
    setError(null);
  }

  const spot = spots.find((s) => s.spot_id === spotId)!;
  const period = periodAt(now);
  const previewDate = period ? localDate(period.start) : tab === "date" ? date : today;
  const booked = data.bookings.filter((b) => b.spot_id === spotId && isOpen(b.status));

  /** The period the fields stand for, if sent at `at`. */
  function periodAt(at: Date): Period | null {
    if (tab === "now") {
      if (chosenQuick !== "custom") {
        const ends = quickEnds(at);
        const end = ends.find((q) => q.id === shownQuick(ends, chosenQuick))?.end;
        return end ? { start: at, end } : null;
      }
      if (!isLocalTime(customEnd)) return null;
      const day = localDate(at);
      const end = zonedInstant(day, customEnd);
      return { start: at, end: end > at ? end : zonedInstant(addDays(day, 1), customEnd) };
    }
    if (tab === "date") {
      if (!date || !isLocalTime(from) || !isLocalTime(to)) return null;
      return localPeriod(date, from, to);
    }
    return null;
  }

  function toggleDay(day: number) {
    setWeekdays((days) => (days.includes(day) ? days.filter((d) => d !== day) : [...days, day]));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    let answer: ApiResult<Availability>;
    let added: FreeTime[] = [];
    if (tab === "recurring") {
      if (weekdays.length === 0) return setError(he.publish.pickDay);
      if (!isLocalTime(from) || !isLocalTime(to)) return setError(he.common.required);
      setBusy(true);
      answer = await run(
        api.POST("/api/availability/rules", {
          body: {
            spot_id: spotId,
            weekdays: [...weekdays].sort(),
            start_time: from,
            end_time: to,
            valid_until: validUntil || null,
          },
        }),
      );
    } else {
      const period = periodAt(new Date());
      if (!period) return setError(he.common.required);
      if (minutesBetween(period.start, period.end) < MIN_WINDOW_MINUTES) return setError(he.errors.WINDOW_TOO_SHORT);
      setBusy(true);
      const [start, end] = [period.start.toISOString(), period.end.toISOString()];
      added = addedParts(spotId, start, end, spot.windows);
      answer = await run(api.POST("/api/availability", { body: { spot_id: spotId, start, end } }));
    }
    setBusy(false);
    if (!answer.ok) return setError(messageFor(answer.code));
    // "לבטל" takes back only what this publish added (design 11.1.6, web CR-33 row 1).
    const ruleId = answer.data.spots
      .find((s) => s.spot_id === spotId)
      ?.rules.find((rule) => !spot.rules.some((before) => before.id === rule.id))?.id;
    const undo = tab === "recurring" ? (ruleId ? { ruleId } : null) : added.length > 0 ? { parts: added } : null;
    toast(tab === "recurring" ? he.publish.ruleAdded : he.publish.published(spot.number), {
      action: undo ? { label: he.common.undo, onClick: () => void undoPublish(undo, onUndone) } : undefined,
    });
    onDone(answer.data);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {spots.length > 1 && (
        <ChipRadioGroup
          label={he.publish.spot}
          options={spots.map((s) => ({ value: s.spot_id, label: he.spot(s.number) }))}
          value={spotId}
          onChange={setSpotId}
        />
      )}

      {/* Drawn as tabs, but one choice among three that changes the fields below:
          a radio group, with the arrows (CR-25). */}
      <div
        role="radiogroup"
        aria-label={he.publish.when}
        onKeyDown={radioKeys(TABS, pickTab)}
        className="grid grid-cols-3 gap-1 rounded-full border-ink bg-chip p-1"
      >
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={tab === value}
            tabIndex={tab === value ? 0 : -1}
            onClick={() => pickTab(value)}
            className={cn(
              "min-h-12 rounded-full text-[15px] font-semibold",
              tab === value && "border-2 border-ink bg-surface font-bold",
            )}
          >
            {he.publish.tabs[value]}
          </button>
        ))}
      </div>

      {tab === "now" && (
        <div className="flex flex-col gap-3">
          <ChipRadioGroup
            label={he.publish.untilWhen}
            hideLabel
            options={[...quick.map((q) => ({ value: q.id, label: q.label })), { value: "custom", label: he.publish.custom }]}
            value={quickId}
            onChange={setQuickId}
          />
          {quickId === "custom" && (
            <Field
              label={he.publish.customEnd}
              type="time"
              step={600}
              required
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          )}
        </div>
      )}

      {tab === "date" && (
        <div className="flex flex-col gap-3">
          <Field
            label={he.publish.date}
            type="date"
            required
            min={today}
            max={addDays(today, 30)}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <TimeRange from={from} to={to} onFrom={setFrom} onTo={setTo} />
        </div>
      )}

      {tab === "recurring" && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <Label id={weekdaysId}>{he.publish.weekdays}</Label>
            {/* Several days can be on, so these stay toggles; the group gives them a name. */}
            <div role="group" aria-labelledby={weekdaysId} className="grid grid-cols-7 gap-1">
              {WEEK.map((day) => (
                <button
                  key={day}
                  type="button"
                  aria-pressed={weekdays.includes(day)}
                  onClick={() => toggleDay(day)}
                  className={cn(
                    "flex min-h-12 items-center justify-center rounded-small border-ink text-[15px] font-bold flat:border-2",
                    weekdays.includes(day) ? "bg-free" : "bg-surface",
                  )}
                >
                  {he.time.weekdays[day]}
                </button>
              ))}
            </div>
          </div>
          <TimeRange from={from} to={to} onFrom={setFrom} onTo={setTo} />
          <Field
            label={he.publish.validUntil}
            hint={he.publish.validUntilHint}
            type="date"
            min={today}
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
          />
        </div>
      )}

      {tab !== "recurring" && (
        <DayTimeline
          date={previewDate}
          free={spot.windows}
          booked={booked}
          highlight={period}
          label={he.publish.preview(dayLabel(previewDate, today))}
        />
      )}

      {error && <Notice tone="error">{error}</Notice>}

      {/* What neighbours can learn from a published window (design review DR-1). */}
      <p className="text-[13px] text-muted-foreground">{he.publish.visibility}</p>

      <SheetFooter>
        <Button type="submit" variant="free" size="lg" disabled={busy || !online}>
          {he.publish.submit}
        </Button>
      </SheetFooter>
    </form>
  );
}

function TimeRange({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}) {
  const nextDay = isLocalTime(from) && isLocalTime(to) && to <= from;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label={he.publish.from} type="time" step={600} required value={from} onChange={(e) => onFrom(e.target.value)} />
      <Field
        label={he.publish.to}
        hint={nextDay ? he.search.nextDay : undefined}
        type="time"
        step={600}
        required
        value={to}
        onChange={(e) => onTo(e.target.value)}
      />
    </div>
  );
}

/** The chip shown as chosen: the person's, or the first if theirs has gone. */
export function shownQuick(chips: { id: string }[], chosen: string): string {
  return chosen === "custom" || chips.some((chip) => chip.id === chosen) ? chosen : (chips[0]?.id ?? chosen);
}

/**
 * The chips of the "now" tab: two hours, until the evening, until tomorrow
 * morning. A chip that would give less than half an hour is left out.
 */
export function quickEnds(now: Date): { id: string; label: string; end: Date }[] {
  const today = localDate(now);
  const enough = (end: Date) => minutesBetween(now, end) >= MIN_WINDOW_MINUTES;
  const chips: { id: string; label: string; end: Date }[] = [
    { id: "2h", label: he.publish.twoHours, end: addMinutes(now, 120) },
  ];
  const evening = ["18:00", "23:00"].map((time) => ({ time, end: zonedInstant(today, time) })).find((e) => enough(e.end));
  if (evening) chips.push({ id: "evening", label: he.publish.until(evening.time), end: evening.end });
  const early = zonedParts(now).hour < 6;
  const morning = zonedInstant(early ? today : addDays(today, 1), "08:00");
  if (enough(morning)) {
    chips.push({
      id: "morning",
      label: early ? he.publish.until("08:00") : he.publish.tomorrowAt("08:00"),
      end: morning,
    });
  }
  return chips;
}
