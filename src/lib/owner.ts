// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";

export type OwnerData = {
  availability: Schemas["AvailabilityOut"];
  bookings: Schemas["SpotBookingOut"][];
};

/** An owner's spots with their free time and rules, and the bookings on them. */
export async function loadOwnerData(): Promise<ApiResult<OwnerData>> {
  const [availability, bookings] = await Promise.all([
    run(api.GET("/api/availability")),
    run(api.GET("/api/spots/bookings")),
  ]);
  if (!availability.ok) return availability;
  if (!bookings.ok) return bookings;
  return { ok: true, data: { availability: availability.data, bookings: bookings.data.bookings } };
}
