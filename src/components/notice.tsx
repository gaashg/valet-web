// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { CircleAlertIcon, CircleCheckIcon, InfoIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const tones = {
  info: { className: "bg-chip", Icon: InfoIcon },
  success: { className: "bg-free", Icon: CircleCheckIcon },
  error: { className: "bg-surface text-urgent", Icon: CircleAlertIcon },
} as const;

/** A boxed message. The icon backs up the colour (design 11.3). */
export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: keyof typeof tones;
  children: React.ReactNode;
  className?: string;
}) {
  const { className: toneClass, Icon } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-2 rounded-small border-ink p-3 text-[15px] font-semibold", toneClass, className)}
    >
      <Icon className="mt-0.5 size-5 shrink-0" strokeWidth={2.6} aria-hidden />
      <div className="text-foreground">{children}</div>
    </div>
  );
}
