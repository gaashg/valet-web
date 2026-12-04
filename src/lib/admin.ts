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

/** A wa.me link that opens WhatsApp with the text ready, without a chosen contact. */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** "HH:MM" from the API is shown as is; an input of type time gives the same shape. */
export function isHourMinute(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
