// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Schemas } from "@/lib/api/client";

type Me = Schemas["MeOut"];
export type Point = [number, number];

/** The building the person manages: an active building-admin membership. */
export function adminBuilding(me: Me): Schemas["MembershipOut"] | null {
  return me.memberships.find((m) => m.role === "building_admin" && m.status === "active") ?? null;
}

/** A building admin anywhere, or the system admin: two-factor is required (design 6.2). */
export function isAdmin(me: Me): boolean {
  return me.is_system_admin || me.memberships.some((m) => m.role === "building_admin");
}

/**
 * An admin whose session passed only one step. The API refuses it on every route but
 * the way to two-factor (open issue 16), so the app asks for the code first, or sets
 * one up.
 */
export function adminNeedsSecondFactor(me: Me): boolean {
  return isAdmin(me) && me.aal !== "aal2";
}

/** Spot numbers in the order people expect: "2" before "10", then text. */
export function compareLabels(a: string, b: string): number {
  return a.localeCompare(b, "he", { numeric: true, sensitivity: "base" });
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const round4 = (value: number) => Math.round(value * 10_000) / 10_000;

/**
 * A rectangle dragged on the plan, from two corners in fractions of the
 * image (0–1), as the four-point polygon the API stores. Null when the
 * rectangle is too thin to tap: a stray click, not a mark.
 */
export function rectPolygon(a: Point, b: Point, minSide = 0.01): Point[] | null {
  const x1 = clamp01(Math.min(a[0], b[0]));
  const x2 = clamp01(Math.max(a[0], b[0]));
  const y1 = clamp01(Math.min(a[1], b[1]));
  const y2 = clamp01(Math.max(a[1], b[1]));
  if (x2 - x1 < minSide || y2 - y1 < minSide) return null;
  return [
    [round4(x1), round4(y1)],
    [round4(x2), round4(y1)],
    [round4(x2), round4(y2)],
    [round4(x1), round4(y2)],
  ];
}

/** Marks on one plan: spot id to polygon, or null for a mark being removed. */
export type Marks = Record<string, Point[] | null>;

/** The marks a plan has on the server. */
export function marksOf(map: Schemas["MapOut"]): Marks {
  return Object.fromEntries(map.spots.map((s) => [s.spot_id, s.polygon as Point[]]));
}

export function samePolygon(a: Point[] | null | undefined, b: Point[] | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return a.length === b.length && a.every(([x, y], i) => x === b[i]?.[0] && y === b[i]?.[1]);
}

/** The spots whose mark differs from the saved one. */
export function changedSpots(saved: Marks, marks: Marks): string[] {
  return Object.keys({ ...saved, ...marks }).filter((id) => !samePolygon(saved[id], marks[id]));
}

/**
 * The drafts that still differ from their plan on the server (CR-15). A draft that
 * was saved, or whose plan was deleted, drops out.
 */
export function unsavedDrafts(drafts: Record<string, Marks>, maps: Schemas["MapOut"][]): Record<string, Marks> {
  return Object.fromEntries(
    maps
      .filter((map) => drafts[map.id] && changedSpots(marksOf(map), drafts[map.id]!).length > 0)
      .map((map) => [map.id, drafts[map.id]!]),
  );
}

/** A new mark in the middle of the plan, for the keyboard (CR-14). */
export const MIDDLE_MARK: Point[] = rectPolygon([0.45, 0.45], [0.55, 0.55])!;

const ARROWS: Record<string, Point> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** How far an arrow key moves a mark: 1% of the plan, or 5% with Shift. Null for other keys. */
export function arrowStep(key: string, big: boolean): Point | null {
  const arrow = ARROWS[key];
  if (!arrow) return null;
  const step = big ? 0.05 : 0.01;
  return [arrow[0] * step, arrow[1] * step];
}

function bounds(polygon: Point[]): [Point, Point] {
  const xs = polygon.map(([x]) => x);
  const ys = polygon.map(([, y]) => y);
  return [
    [Math.min(...xs), Math.min(...ys)],
    [Math.max(...xs), Math.max(...ys)],
  ];
}

/** A mark moved by [dx, dy], stopping at the plan's edges. */
export function moveMark(polygon: Point[], [dx, dy]: Point): Point[] {
  const [[x1, y1], [x2, y2]] = bounds(polygon);
  const mx = Math.min(Math.max(dx, -x1), 1 - x2);
  const my = Math.min(Math.max(dy, -y1), 1 - y2);
  return polygon.map(([x, y]) => [round4(x + mx), round4(y + my)]);
}

/**
 * A mark resized from its far corner (right and bottom on the image) by [dx, dy]:
 * a rectangle, inside the plan, at least 1% a side.
 */
export function resizeMark(polygon: Point[], [dx, dy]: Point): Point[] {
  const [[x1, y1], [x2, y2]] = bounds(polygon);
  const right = Math.min(Math.max(x2 + dx, x1 + 0.01), 1);
  const bottom = Math.min(Math.max(y2 + dy, y1 + 0.01), 1);
  return rectPolygon([x1, y1], [right, bottom], 0)!;
}

/** Where a mark is, in whole percents of the plan: left, top, width, height. */
export function markBox(polygon: Point[]): [number, number, number, number] {
  const [[x1, y1], [x2, y2]] = bounds(polygon);
  const pct = (value: number) => Math.round(value * 100);
  return [pct(x1), pct(y1), pct(x2 - x1), pct(y2 - y1)];
}

/** The SVG points attribute for a polygon on a 0–1 by 0–1 view box. */
export function svgPoints(polygon: Point[]): string {
  return polygon.map(([x, y]) => `${x},${y}`).join(" ");
}

/** The middle of a polygon's bounding box, for its label. */
export function polygonCenter(polygon: Point[]): Point {
  const xs = polygon.map(([x]) => x);
  const ys = polygon.map(([, y]) => y);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** The size to draw an image at so its long side is at most maxSide. Never upscales. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** A spot in the invite form, with the ids of the people assigned to it now. */
export type InviteSpot = { number: string; holders: string[] };

/**
 * Picking a spot for a "replace" invite also picks the other spots of its holders
 * (open issue 3): a holder with no spot left leaves the building, and one who keeps a
 * spot stays. The admin unpicks a spot that stays with them. The order is `spots`'.
 */
export function pickForReplace(current: string[], number: string, spots: InviteSpot[]): string[] {
  const holders = new Set(spots.find((spot) => spot.number === number)?.holders ?? []);
  const added = new Set([number]);
  for (const spot of spots) if (spot.holders.some((id) => holders.has(id))) added.add(spot.number);
  return spots.map((spot) => spot.number).filter((n) => current.includes(n) || added.has(n));
}

/** A wa.me link that opens WhatsApp with the text ready, without a chosen contact. */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** "HH:MM" from the API is shown as is; an input of type time gives the same shape. */
export function isHourMinute(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * Whether arrival instructions look like they hold a gate code (design review DR-17).
 * They show on the guest page, which anyone with the link can open. A soft warning
 * only, never a block: 4 or more digits in a row, "#", or one of `words`
 * (he.admin.settings.codeWords).
 */
export function looksLikeCode(text: string, words: readonly string[]): boolean {
  return /\d{4,}/.test(text) || text.includes("#") || words.some((word) => text.includes(word));
}

/**
 * A building name as the server saves it, or null when it would refuse it: NFC, one space
 * between words, 2 to 60 characters, and no control or direction characters (2026-12-11).
 */
export function cleanBuildingName(text: string): string | null {
  const normalized = text.normalize("NFC");
  if (/\p{C}/u.test(normalized)) return null;
  const name = normalized.split(/\s+/u).filter(Boolean).join(" ");
  return name.length >= 2 && name.length <= 60 ? name : null;
}
