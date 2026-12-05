// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Schemas } from "@/lib/api/client";
import { periodLabel } from "@/lib/bookings";
import { formatTime } from "@/lib/time";
import { he } from "@/strings/he";

// Guest links (design 7.10). The server keeps only a hash of a link's token, so
// the booker's browser keeps the token, by link id, to share the same link again.
// The guest's browser keeps a device token: proof that it marked "חניתי כאן".

const TOKENS_KEY = "valet.guestLinks";
const DEVICE_KEY = "valet.guestDevice";
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/;

/** The page that opens a link. The token goes after "#", which browsers never send to a server. */
export const GUEST_PATH = "/g";

type Stored = Record<string, { token: string; expires: string }>;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readTokens(): Stored {
  try {
    const parsed: unknown = JSON.parse(storage()?.getItem(TOKENS_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Stored) : {};
  } catch {
    return {};
  }
}

/** The token of one of my links, if this browser made it and it hasn't expired. */
export function linkToken(passId: string, now: Date = new Date()): string | null {
  const entry = readTokens()[passId];
  if (!entry || new Date(entry.expires) <= now || !isToken(entry.token)) return null;
  return entry.token;
}

/** Forget every link token this browser kept: the person logged out (CR-10). */
export function forgetLinkTokens(): void {
  try {
    storage()?.removeItem(TOKENS_KEY);
  } catch {
    // Blocked storage held nothing.
  }
}

/** Keep a new link's token. Expired ones are dropped on the way. */
export function keepLinkToken(passId: string, token: string, expires: string, now: Date = new Date()): void {
  const kept = Object.fromEntries(Object.entries(readTokens()).filter(([, e]) => new Date(e.expires) > now));
  kept[passId] = { token, expires };
  try {
    storage()?.setItem(TOKENS_KEY, JSON.stringify(kept));
  } catch {
    // Full or blocked storage: the link can still be shared now, just not again later.
  }
}

export function forgetLinkToken(passId: string): void {
  const kept = readTokens();
  delete kept[passId];
  try {
    storage()?.setItem(TOKENS_KEY, JSON.stringify(kept));
  } catch {
    // Nothing to do.
  }
}

export function isToken(value: string | null | undefined): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

export function linkUrl(token: string, origin: string = window.location.origin): string {
  return `${origin}${GUEST_PATH}#${token}`;
}

/** The token in the guest page's address: "#<token>". */
export function tokenFromHash(hash: string): string | null {
  const token = hash.replace(/^#/, "");
  return isToken(token) ? token : null;
}

export function deviceToken(): string | null {
  const value = storage()?.getItem(DEVICE_KEY) ?? null;
  return isToken(value) ? value : null;
}

export function keepDeviceToken(token: string): void {
  try {
    storage()?.setItem(DEVICE_KEY, token);
  } catch {
    // Without storage this browser can't mark "פיניתי" later; the booker can.
  }
}

type Shared = Pick<Schemas["MyBookingOut"], "number" | "start" | "end">;

function spotsLabel(bookings: Shared[]): string {
  const numbers = bookings.map((b) => b.number);
  return numbers.length === 1 ? he.guests.oneSpot(numbers[0]!) : he.guests.manySpots(numbers.join(", "));
}

/** The message the share menu opens with (design 8.6 item 3). */
export function inviteText(bookings: Shared[], url: string, now: Date): string {
  const first = bookings[0]!;
  return he.guests.invite(spotsLabel(bookings), periodLabel(first.start, first.end, now), url);
}

/** The reminder the booker sends from the reminder's button (design 7.10 item 15). */
export function reminderText(bookings: Shared[], url: string): string {
  const end = bookings.map((b) => b.end).sort()[bookings.length - 1]!;
  return he.guests.reminder(spotsLabel(bookings), formatTime(end), url);
}

type Grouped = Pick<Schemas["MyBookingOut"], "id" | "start" | "end" | "for_guest" | "status" | "guest_pass_id">;

/**
 * The bookings one link covers, with this one first (design 7.10 item 14). A booking
 * that has a link goes with that link's other open bookings. One without a link goes
 * with my other guest bookings for the same time that have no link either.
 */
export function shareGroup<T extends Grouped>(booking: T, bookings: T[]): T[] {
  const open = (b: T) => b.status === "confirmed" || b.status === "active" || b.status === "overstay";
  const others = bookings.filter((b) => b.id !== booking.id && b.for_guest && open(b));
  const group = booking.guest_pass_id
    ? others.filter((b) => b.guest_pass_id === booking.guest_pass_id)
    : others.filter((b) => !b.guest_pass_id && b.start === booking.start && b.end === booking.end);
  return [booking, ...group];
}

export type LinkPlan =
  | { kind: "reuse"; passId: string; token: string }
  | { kind: "create" }
  | { kind: "replace" }; // a link exists, but this browser doesn't have its token

/** Whether the share sheet can reuse a link, should make one, or must ask first. */
export function linkPlan(bookings: Pick<Schemas["MyBookingOut"], "guest_pass_id">[], now: Date = new Date()): LinkPlan {
  const passes = new Set(bookings.map((b) => b.guest_pass_id ?? null));
  if (passes.size === 1 && passes.has(null)) return { kind: "create" };
  if (passes.size === 1) {
    const passId = [...passes][0]!;
    const token = linkToken(passId, now);
    if (token) return { kind: "reuse", passId, token };
  }
  return { kind: "replace" };
}

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/**
 * Open the phone's share menu, or copy when there is none (design 7.10 item 2).
 * Call it straight from a tap: browsers allow sharing only then.
 */
export async function shareText(text: string): Promise<ShareOutcome> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  return copyText(text);
}

export async function copyText(text: string): Promise<ShareOutcome> {
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

/** Waze and Google Maps links to an address (design 12.5.5 item 6). */
export function navigationLinks(address: string): { waze: string; maps: string } {
  const query = encodeURIComponent(address);
  return {
    waze: `https://waze.com/ul?q=${query}&navigate=yes`,
    maps: `https://www.google.com/maps/dir/?api=1&destination=${query}`,
  };
}

// ---- The guest page's visit (CR-18) ----

/** The plan image links last 10 minutes; ask for fresh ones a little before. */
export const PLAN_REFRESH_MS = 8 * 60_000;

/**
 * What the guest page has told the server about the link it shows. It lives for
 * the page, not for one load: a refresh after a failed "חניתי כאן" is not another
 * visit, and doesn't download the plans again.
 */
export type Visit = { token: string; counted: boolean; plansAt: number; stopped: boolean };

export function newVisit(): Visit {
  return { token: "", counted: false, plansAt: 0, stopped: false };
}

/**
 * What the next /api/pass/view asks: "opened" until an answer counted the visit,
 * and the plans when their links are about to expire. Another link starts over.
 */
export function viewFlags(visit: Visit, token: string, now: number): { opened: boolean; plans: boolean } {
  if (visit.token !== token) Object.assign(visit, newVisit(), { token });
  return { opened: !visit.counted, plans: now - visit.plansAt > PLAN_REFRESH_MS };
}

type ViewAnswer = { ok: true; data: { released: boolean } } | { ok: false; code: string };

/**
 * Note an answer to the flags from viewFlags(). False when the page moved to
 * another link meanwhile: the answer is for the old one, so drop it. A released
 * link, or one that no longer works, stops the polling.
 */
export function viewAnswered(
  visit: Visit,
  token: string,
  flags: { plans: boolean },
  answer: ViewAnswer,
  now: number,
): boolean {
  if (visit.token !== token) return false;
  if (answer.ok) {
    visit.counted = true;
    if (flags.plans) visit.plansAt = now;
    if (answer.data.released) visit.stopped = true;
  } else if (answer.code === "PASS_INVALID") {
    visit.stopped = true;
  }
  return true;
}
