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

export type ParkingRequest = Schemas["RequestOut"];
export type RequestList = Schemas["RequestsOut"];
export type RequestSpot = Schemas["RequestSpotOut"];
export type RequestStatus = Schemas["RequestStatus"];

/** How often an open request's screen checks for answers. */
export const POLL_MS = 15_000;
/** The server's limits on a request (design 7.9). */
export const MAX_QUANTITY = 10;
export const NOTE_LENGTH = 140;

/** A count of spots as a word, as the design writes it: 2 → "שתיים". */
export function countWord(count: number): string {
  return he.requests.countWords[count - 1] ?? String(count);
}

/** "אשמח למצוא 2 חניות - דנה". */
export function requestTitle(request: { quantity: number; name: string }): string {
  return he.requests.ask(request.quantity, request.name);
}

/** The requester's own request, without their own name. */
export function myRequestTitle(request: { quantity: number }): string {
  return he.requests.myAsk(request.quantity);
}

/** "אחת מתוך שתיים", or that nothing was found yet. */
export function progressText(found: number, quantity: number): string {
  return found === 0 ? he.requests.noneYet : he.requests.progress(countWord(found), countWord(quantity));
}

/** What the requester sees once a request is no longer open. */
export function closedText(status: RequestStatus): string {
  switch (status) {
    case "filled":
      return he.requests.closed.filled;
    case "partial":
      return he.requests.closed.partial;
    case "cancelled":
      return he.requests.closed.cancelled;
    default:
      return he.requests.closed.expired;
  }
}

/** The notification button "החנייה שלי פנויה" opens the request with ?do=offer. */
export function offerFromSearch(search: string): boolean {
  return new URLSearchParams(search).get("do") === "offer";
}

export type RequestDraft = { start: Date; end: Date; quantity: number };

/** The link from search to the request form, with the period and how many spots. */
export function newRequestHref(draft: { start: string | Date; end: string | Date; quantity: number }): string {
  const params = new URLSearchParams({
    start: toDate(draft.start).toISOString(),
    end: toDate(draft.end).toISOString(),
    quantity: String(draft.quantity),
  });
  return `/requests/new?${params}`;
}

/** The form's starting values from that link. Anything odd is dropped, not trusted. */
export function draftFromSearch(search: string): Partial<RequestDraft> {
  const params = new URLSearchParams(search);
  const draft: Partial<RequestDraft> = {};
  const start = parseInstant(params.get("start"));
  const end = parseInstant(params.get("end"));
  if (start && end && end > start && end.getTime() - start.getTime() <= 14 * 24 * 60 * MINUTE_MS) {
    draft.start = start;
    draft.end = end;
  }
  const quantity = Number(params.get("quantity"));
  if (Number.isInteger(quantity) && quantity >= 1) draft.quantity = Math.min(quantity, MAX_QUANTITY);
  return draft;
}

function parseInstant(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The requests a home card cycles through, and the one at `index`. */
export function cardAt<T>(items: T[], index: number): { item: T; position: number } | null {
  if (items.length === 0) return null;
  const position = ((index % items.length) + items.length) % items.length;
  return { item: items[position]!, position };
}
