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
import { useCallback, useState } from "react";

import { ChoiceChip } from "@/components/choice-chip";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { type PeriodValue } from "@/lib/period";
import { isLocalTime, localDate, type LocalDate } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

/**
 * The fields' value, with "today" from the clock (CR-20): a screen left open past
 * midnight means the new day by "היום", and its date field no longer allows
 * yesterday. Until the person changes the fields, a new day brings new defaults.
 */
export function usePeriod(initial: (now: Date) => PeriodValue) {
  const now = useNow();
  const today = localDate(now);
  const [value, setValue] = useState(() => initial(now));
  const [touched, setTouched] = useState(false);
  const [shownOn, setShownOn] = useState(today);
  if (today !== shownOn) {
    setShownOn(today);
    if (!touched) setValue(initial(now));
  }
  const change = useCallback((next: PeriodValue) => {
    setTouched(true);
    setValue(next);
  }, []);
  return { now, today, value, change };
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
