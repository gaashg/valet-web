// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { MinusIcon, PlusIcon } from "lucide-react";

import { ChoiceChip } from "@/components/choice-chip";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { addDays, isLocalTime, type LocalDate, type LocalTime } from "@/lib/time";
import { he } from "@/strings/he";

export type Day = "today" | "tomorrow" | "date";

export type PeriodValue = { day: Day; date: LocalDate; from: LocalTime; to: LocalTime };

/** Which chip a local date falls on. */
export function dayOf(date: LocalDate, today: LocalDate): Day {
  return date === today ? "today" : date === addDays(today, 1) ? "tomorrow" : "date";
}

/** The date the fields stand for. */
export function chosenDate(value: PeriodValue, today: LocalDate): LocalDate {
  return value.day === "today" ? today : value.day === "tomorrow" ? addDays(today, 1) : value.date;
}

/**
 * When: today, tomorrow or a date, then from and to, in 10-minute steps. An end
 * before the start is the next day. Used by search and by the request form.
 */
export function PeriodFields({
  today,
  value,
  onChange,
}: {
  today: LocalDate;
  value: PeriodValue;
  onChange: (value: PeriodValue) => void;
}) {
  const { day, date, from, to } = value;
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label>{he.search.when}</Label>
        <div className="flex flex-wrap gap-2">
          {(["today", "tomorrow", "date"] as const).map((choice) => (
            <ChoiceChip key={choice} selected={day === choice} onToggle={() => onChange({ ...value, day: choice })}>
              {he.search[choice]}
            </ChoiceChip>
          ))}
        </div>
      </div>
      {day === "date" && (
        <Field
          label={he.search.dateField}
          type="date"
          required
          min={today}
          value={date}
          onChange={(e) => onChange({ ...value, date: e.target.value })}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={he.search.from}
          type="time"
          step={600}
          required
          value={from}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
        />
        <Field
          label={he.search.to}
          hint={isLocalTime(from) && isLocalTime(to) && to <= from ? he.search.nextDay : undefined}
          type="time"
          step={600}
          required
          value={to}
          onChange={(e) => onChange({ ...value, to: e.target.value })}
        />
      </div>
    </>
  );
}

/** How many spots, with plus and minus buttons. */
export function QuantityPicker({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[15px] font-semibold">{he.search.quantity}</span>
      <div className="flex items-center gap-3">
        <Button
          variant="surface"
          size="icon"
          aria-label={he.search.more}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <PlusIcon className="size-5" strokeWidth={2.8} aria-hidden />
        </Button>
        <output aria-live="polite" className="min-w-8 text-center text-[22px] font-bold">
          {value}
        </output>
        <Button
          variant="surface"
          size="icon"
          aria-label={he.search.less}
          disabled={value <= 1}
          onClick={() => onChange(value - 1)}
        >
          <MinusIcon className="size-5" strokeWidth={2.8} aria-hidden />
        </Button>
      </div>
    </div>
  );
}
