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
 * The booking limits of the person's active building (web CR-2). The defaults when there
 * is none, or when the API is older than the field.
 */
export function limitsOf(me: Schemas["MeOut"]): Limits {
  const active = me.memberships.find((m) => m.status === "active");
  return (active as Partial<Schemas["MembershipOut"]> | undefined)?.limits ?? DEFAULT_LIMITS;
}
