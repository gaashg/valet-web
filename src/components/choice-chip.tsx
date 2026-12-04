// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** A toggle button for picking from a list. The check mark backs up the colour. */
export function ChoiceChip({
  selected,
  onToggle,
  children,
  className,
}: {
  selected: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-ink px-4 ticket:border-2 text-[15px] font-semibold shadow-hard-sm transition-transform duration-75 active:translate-y-[3px] active:shadow-none",
        selected ? "bg-free" : "bg-surface",
        className,
      )}
    >
      {selected && <CheckIcon className="size-4" strokeWidth={2.8} aria-hidden />}
      {children}
    </button>
  );
}
