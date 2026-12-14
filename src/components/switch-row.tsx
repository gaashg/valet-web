// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useId } from "react";

import { useOnline } from "@/lib/online";
import { cn } from "@/lib/utils";

/**
 * An on/off setting: a label, a line of help and a switch. Only the switch changes it,
 * not a tap on the text (the owner, 2026-12-14); the switch is named by the label and
 * described by the help, and its touch area is 48px. Each one saves at once, so it's
 * off while offline (CR-29).
 */
export function SwitchRow({
  label,
  help,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  help: string;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  const online = useOnline();
  const id = useId();
  const off = disabled || !online;
  return (
    <div className={cn("flex min-h-12 items-center gap-3", off && "opacity-60")}>
      <span className="flex flex-1 flex-col">
        <span id={`${id}-label`} className="text-[15px] font-bold">
          {label}
        </span>
        <span id={`${id}-help`} className="text-[13px] text-muted-foreground">
          {help}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-help`}
        disabled={off}
        onClick={() => onChange(!checked)}
        className="flex min-h-12 min-w-16 shrink-0 items-center justify-center"
      >
        <span
          aria-hidden
          className={cn(
            "flex h-8 w-14 items-center rounded-full border-ink p-0.5 flat:border-2 transition-colors",
            checked ? "justify-end bg-free" : "justify-start bg-chip",
          )}
        >
          <span className="size-6 rounded-full border-2 border-ink bg-surface" />
        </span>
      </button>
    </div>
  );
}
