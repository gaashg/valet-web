// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { LucideIcon } from "lucide-react";

/** An empty state: an icon, a line of text and at most one action (design 12.4). */
export function EmptyState({
  Icon,
  title,
  body,
  action,
}: {
  Icon: LucideIcon;
  title?: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-card border-ink bg-surface p-6 text-center shadow-hard-lg">
      <span className="flex size-14 items-center justify-center rounded-full border-ink bg-chip">
        <Icon className="size-7" strokeWidth={2.4} aria-hidden />
      </span>
      {title && <h2 className="text-[20px] font-bold">{title}</h2>}
      <p className="text-[15px] text-muted-foreground">{body}</p>
      {action}
    </section>
  );
}
