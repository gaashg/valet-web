// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

/**
 * Idempotency keys for the calls that create bookings or requests (CR-4).
 *
 * When the answer is lost on the way back, the server may already have booked. The
 * retry sends the same key, and the server answers with what the first call made
 * instead of booking another spot.
 *
 * The caller passes what makes the attempt: the period and the spots, say, but not
 * "for a guest", so a retry after the person changed only that is still the same
 * attempt. The same attempt gets the same key, and a changed one gets a new key.
 * Make one per opened sheet or form, so a later, separate booking is new.
 */
export function createAttempts(newKey: () => string = randomKey): (attempt: unknown) => string {
  let last: { attempt: string; key: string } | null = null;
  return (attempt) => {
    const text = JSON.stringify(attempt);
    if (last?.attempt !== text) last = { attempt: text, key: newKey() };
    return last.key;
  };
}

/** A random UUID. randomUUID() needs HTTPS, so on a local http address it's built by hand. */
export function randomKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8]! & 0x3f) | 0x80; // variant 10
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
