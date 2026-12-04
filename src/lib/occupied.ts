// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Schemas } from "@/lib/api/client";
import { formatTime, toDate } from "@/lib/time";
import { he } from "@/strings/he";

export type Report = Schemas["ReportOut"];
export type TimelineItem = Schemas["TimelineItemOut"];
export type Answer = Schemas["Answer"];

/** How often an open report's screen checks for answers. */
export const POLL_MS = 10_000;

/** One line of the reporter's timeline (design 12.5.3). */
export function timelineText(item: TimelineItem): string {
  const name = item.name ?? "";
  switch (item.type) {
    case "reported":
      return he.occupied.reported;
    case "sent_booker": {
      const end = item.end ?? item.at;
      return he.occupied.sentBooker(name, formatTime(end), toDate(end) <= toDate(item.at));
    }
    case "answer":
      return item.answer === "coming" ? he.occupied.answerComing(name) : he.occupied.answerNotMe(name);
    case "broadcast":
      return item.reason === "not_me"
        ? he.occupied.broadcastNotMe(item.count ?? 0)
        : he.occupied.broadcastNoBooking(item.count ?? 0);
    case "resolved":
      return he.occupied.resolvedEvent;
    case "expired":
      return he.occupied.expiredEvent;
  }
}

/** The answer a notification button carries (`?answer=coming`), if any. */
export function answerFromSearch(search: string): Answer | null {
  const value = new URLSearchParams(search).get("answer");
  return value === "coming" || value === "not_me" ? value : null;
}

export type BookingLink = { booking: string; action: "vacate" | "extend" | "contact" | "remind" };

/** A booking notification's button (`/history?booking=<id>&do=vacate`), if any. "remind" is a guest reminder. */
export function bookingLinkFromSearch(search: string): BookingLink | null {
  const params = new URLSearchParams(search);
  const booking = params.get("booking");
  const action = params.get("do");
  if (!booking || !/^[0-9a-f-]{36}$/i.test(booking)) return null;
  if (action !== "vacate" && action !== "extend" && action !== "contact" && action !== "remind") return null;
  return { booking, action };
}
