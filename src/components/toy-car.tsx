// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { cn } from "@/lib/utils";

/**
 * The toy car from the home mockup (docs/mockups/home-toy-v3.html), drawn with
 * the theme's colours. It faces the start of the line: left in RTL.
 */
export function ToyCar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 64" aria-hidden className={cn("h-[60px] w-[112px]", className)}>
      <g transform="translate(120 0) scale(-1 1)" stroke="var(--foreground)" strokeLinejoin="round">
        <path
          d="M14 40 L22 24 Q26 16 36 16 L76 16 Q86 16 92 24 L102 36 Q112 38 112 46 L112 50 Q112 54 108 54 L12 54 Q8 54 8 50 L8 46 Q8 40 14 40 Z"
          fill="var(--urgent)"
          strokeWidth="3"
        />
        <path d="M30 26 Q32 21 38 21 L54 21 L54 36 L26 36 Z" fill="var(--background)" strokeWidth="2.5" />
        <path d="M60 21 L76 21 Q83 21 87 27 L93 36 L60 36 Z" fill="var(--background)" strokeWidth="2.5" />
        <rect x="104" y="40" width="6" height="5" rx="2" fill="var(--primary)" strokeWidth="1.5" />
        <circle cx="32" cy="54" r="10" fill="var(--foreground)" stroke="none" />
        <circle cx="32" cy="54" r="4" fill="var(--road)" stroke="none" />
        <circle cx="90" cy="54" r="10" fill="var(--foreground)" stroke="none" />
        <circle cx="90" cy="54" r="4" fill="var(--road)" stroke="none" />
      </g>
    </svg>
  );
}

/** The road strip with dashed lane marks, as on the active-booking card. */
export function Road({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex h-[72px] items-center justify-between rounded-[18px] bg-road bg-[linear-gradient(90deg,var(--surface)_0_12px,transparent_12px_24px)] bg-[length:24px_4px] bg-[position:0_50%] bg-repeat-x px-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
