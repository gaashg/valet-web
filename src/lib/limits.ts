// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Schemas } from "@/lib/api/client";

export type Limits = Schemas["BookingLimitsOut"];

/** Design 7.1's defaults: what a building has until its admin changes them. */
export const DEFAULT_LIMITS: Limits = {
  max_booking_minutes: 12 * 60,
  max_days_ahead: 14,
  max_future_bookings: 4,
};

/**
 * A default period of `minutes`, cut to the building's longest booking, in whole
 * 10-minute slots: a longer one makes search answer BOOKING_TOO_LONG (CR-2).
 */
export function windowMinutes(minutes: number, limits: Limits): number {
  return Math.max(10, Math.min(minutes, Math.floor(limits.max_booking_minutes / 10) * 10));
}

/** The most spots one search or request may ask for: never more than one person may hold. */
export function quantityMax(cap: number, limits: Limits): number {
  return Math.max(1, Math.min(cap, limits.max_future_bookings));
}

/**
 * The booking limits of the person's active building (web CR-2). The defaults when there
 * is none, or when the API is older than the field.
 */
export function limitsOf(me: Schemas["MeOut"]): Limits {
  const active = me.memberships.find((m) => m.status === "active");
  return (active as Partial<Schemas["MembershipOut"]> | undefined)?.limits ?? DEFAULT_LIMITS;
}
