// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Schemas } from "@/lib/api/client";
import { MINUTE_MS, toDate } from "@/lib/time";
import { he } from "@/strings/he";

export type Usage = Schemas["UsageOut"];

/** The tick runs every 5 minutes. Three missed runs mean the scheduler stopped. */
export const STALE_TICK_MINUTES = 15;
/** From this share of a free tier, the meter warns. */
export const NEAR_LIMIT = 0.8;

const MB = 1024 * 1024;
const number = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 1 });

export function megabytes(bytes: number): string {
  return he.system.megabytes(number.format(bytes / MB));
}

export type Meter = {
  label: string;
  text: string;
  share: number | null;
  near: boolean;
};

function meter(
  label: string,
  used: number | null,
  limit: number,
  format: (value: number) => string,
): Meter {
  if (used === null)
    return { label, text: he.system.unknown, share: null, near: false };
  const share = limit > 0 ? Math.min(1, used / limit) : 0;
  return {
    label,
    text: he.system.of(format(used), format(limit)),
    share,
    near: share >= NEAR_LIMIT,
  };
}

/** The free tiers, in the order the screen shows them. */
export function meters(usage: Usage): Meter[] {
  const m = he.system.meters;
  const plain = (value: number) => number.format(value);
  return [
    meter(
      m.database,
      usage.database_bytes,
      usage.database_limit_bytes,
      megabytes,
    ),
    meter(m.storage, usage.storage_bytes, usage.storage_limit_bytes, megabytes),
    meter(m.activeUsers, usage.active_users, usage.active_users_limit, plain),
    meter(m.emails, usage.emails_today, usage.emails_limit, plain),
  ];
}

/** True when the last tick ran but some of its jobs failed (the server's log has which). */
export function tickHadFailures(
  lastTick: string | null,
  lastOkTick: string | null,
): boolean {
  if (!lastTick) return false;
  return (
    !lastOkTick || toDate(lastOkTick).getTime() < toDate(lastTick).getTime()
  );
}

/** True when the last tick is older than it should be. */
export function tickIsStale(lastTick: string | null, now: Date): boolean {
  if (!lastTick) return true;
  return (
    now.getTime() - toDate(lastTick).getTime() > STALE_TICK_MINUTES * MINUTE_MS
  );
}
