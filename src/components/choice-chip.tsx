// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { CheckIcon } from "lucide-react";
import { useId } from "react";

import { useOnline } from "@/lib/online";
import { radioStep } from "@/lib/radio-keys";
import { cn } from "@/lib/utils";

/**
 * A chip for picking from a list. The check mark backs up the colour.
 *
 * On its own it's a toggle (`aria-pressed`), for picking several (weekdays, spots)
 * or one thing on and off. Inside a ChipRadioGroup it's a radio (CR-25).
 */
export function ChoiceChip({
  selected,
  onToggle,
  children,
  className,
  radio,
  needsNetwork = false,
}: {
  selected: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  className?: string;
  /** Set by ChipRadioGroup: a radio, in the Tab order only when it's the group's stop. */
  radio?: { tabStop: boolean };
  /** A chip that saves at once: off while offline (CR-29). */
  needsNetwork?: boolean;
}) {
  const online = useOnline();
  return (
    <button
      type="button"
      disabled={needsNetwork && !online}
      {...(radio
        ? { role: "radio", "aria-checked": selected, tabIndex: radio.tabStop ? 0 : -1 }
        : { "aria-pressed": selected })}
      onClick={onToggle}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-ink px-4 flat:border-2 text-[15px] font-semibold shadow-hard-sm transition-transform duration-75 active:translate-y-[3px] active:shadow-none disabled:pointer-events-none disabled:opacity-55",
        selected ? "bg-free" : "bg-surface",
        className,
      )}
    >
      {selected && <CheckIcon className="size-4" strokeWidth={2.8} aria-hidden />}
      {children}
    </button>
  );
}

/**
 * The arrow keys of a radiogroup whose radios are in `values`' order: they move
 * the focus and the choice together, as a native radio group does (CR-25).
 */
export function radioKeys<T>(values: readonly T[], onChange: (value: T) => void) {
  return (event: React.KeyboardEvent<HTMLElement>) => {
    const radios = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    const index = radios.indexOf(event.target as HTMLElement);
    const next = index < 0 ? null : radioStep(event.key, index, radios.length);
    const radio = next === null ? undefined : radios[next];
    if (next === null || !radio || next >= values.length) return;
    event.preventDefault();
    radio.focus();
    onChange(values[next] as T);
  };
}

/**
 * One choice from several, as chips (CR-25): a radiogroup named by its visible
 * label. Tab reaches the chosen chip (or the first), and the arrows move the choice,
 * right to left.
 */
export function ChipRadioGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  hideLabel = false,
  needsNetwork = false,
  className,
}: {
  label: React.ReactNode;
  /** Each choice saves at once: off while offline (CR-29). */
  needsNetwork?: boolean;
  /** The label for screen readers only, when the sheet's title already says it. */
  hideLabel?: boolean;
  options: readonly { value: T; label: React.ReactNode }[];
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}) {
  const id = useId();
  const stop = options.some((option) => option.value === value) ? value : (options[0]?.value ?? null);

  return (
    <div className="flex flex-col gap-2">
      <span id={id} className={hideLabel ? "sr-only" : "text-[15px] leading-none font-semibold"}>
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={id} onKeyDown={radioKeys(options.map((option) => option.value), onChange)} className={cn("flex flex-wrap gap-2", className)}>
        {options.map((option) => (
          <ChoiceChip
            key={option.value}
            selected={option.value === value}
            onToggle={() => onChange(option.value)}
            radio={{ tabStop: option.value === stop }}
            needsNetwork={needsNetwork}
          >
            {option.label}
          </ChoiceChip>
        ))}
      </div>
    </div>
  );
}
