// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useOnline } from "@/lib/online";
import { cn } from "@/lib/utils";

/**
 * An on/off setting: a label, a line of help and a switch, as one 48px button.
 * Each one saves at once, so it's off while offline (CR-29).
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
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled || !online}
      onClick={() => onChange(!checked)}
      className="flex min-h-12 items-center gap-3 text-start disabled:opacity-60"
    >
      <span className="flex flex-1 flex-col">
        <span className="text-[15px] font-bold">{label}</span>
        <span className="text-[13px] text-muted-foreground">{help}</span>
      </span>
      <span
        aria-hidden
        className={cn(
          "flex h-8 w-14 shrink-0 items-center rounded-full border-ink p-0.5 flat:border-2 transition-colors",
          checked ? "justify-end bg-free" : "justify-start bg-chip",
        )}
      >
        <span className="size-6 rounded-full border-2 border-ink bg-surface" />
      </span>
    </button>
  );
}
