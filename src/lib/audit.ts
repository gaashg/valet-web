// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Schemas } from "@/lib/api/client";
import { whenLabel } from "@/lib/notifications";
import { formatTime, localDate } from "@/lib/time";
import { he } from "@/strings/he";

export type AuditEntry = Schemas["AuditEntryOut"];

const t = he.admin.log;

/** The action's label; an action this version doesn't know shows as it is. */
export function actionLabel(action: string): string {
  return Object.hasOwn(t.actions, action) ? t.actions[action]! : action;
}

/** Who did it: a name, the system, or an account that was deleted since. */
export function actorLabel(entry: AuditEntry): string {
  if (entry.by_system) return t.system;
  return entry.actor || t.deleted;
}

/** Like the notification center's times, with the year once it isn't this year's. */
export function logWhen(at: string, now: Date): string {
  const day = localDate(at);
  if (day.slice(0, 4) === localDate(now).slice(0, 4)) return whenLabel(at, now);
  const [year, month, date] = day.split("-");
  return `${Number(date)}.${Number(month)}.${year}, ${formatTime(at)}`;
}

const count = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((item) => (typeof item === "string" ? item : String(item))) : [];
const list = (items: string[]) => items.join(", ");

function fieldNames(action: string, fields: string[]): string {
  const settings = he.admin.settings.fields as Record<string, string>;
  return list(
    fields.map((field) =>
      action === "spot.edit" ? (t.spotFields[field] ?? field) : Object.hasOwn(settings, field) ? settings[field]! : field,
    ),
  );
}

function reasonLabel(action: string, reason: unknown): string | null {
  if (typeof reason !== "string") return null;
  if (action === "member.left") return t.leftReason[reason] ?? null;
  if (reason === "booker") return t.booker;
  if (reason === "tenant_change") return t.tenantChange;
  const reasons = he.mySpot.reasons as Record<string, string>;
  return Object.hasOwn(reasons, reason) ? reasons[reason]! : null;
}

/** The entry's details as short lines. The server sends only the safe keys. */
export function auditDetails(entry: AuditEntry): string[] {
  const { action, details: d } = entry;
  const lines: string[] = [];
  const add = (line: string | null | undefined) => {
    if (line) lines.push(line);
  };

  if (typeof d.by === "string") add(t.cancelledBy[d.by]);
  add(reasonLabel(action, d.reason));
  if (d.kind === "add") add(he.admin.invite.kindAdd);
  if (d.kind === "replace") add(he.admin.invite.kindReplace);
  if (typeof d.number === "string") add(he.spot(d.number));
  if (typeof d.floor === "string") add(he.admin.spots.floor(d.floor));
  if (typeof d.building_name === "string") add(t.buildingName(d.building_name));
  // The day an admin looked at a spot's bookings (open issue 22).
  if (typeof d.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.date)) {
    const [year, month, day] = d.date.split("-");
    add(t.onDay(`${Number(day)}.${Number(month)}.${year}`));
  }

  if (action === "member.left") {
    for (const key of ["bookings", "links", "requests"] as const) {
      const n = count(d[key]);
      if (n) add(t[key](n));
    }
    const released = texts(d.spots);
    if (released.length) add(t.released(list(released)));
  } else if (action === "map.positions") {
    const n = count(d.spots);
    if (n !== null) add(t.marked(n));
  } else {
    const spots = texts(d.spots);
    if (spots.length) add(t.spots(list(spots)));
  }

  const fields = texts(d.fields);
  if (fields.length) add(t.fields(fieldNames(action, fields)));
  const created = count(d.created);
  const updated = count(d.updated);
  if (created !== null && updated !== null) add(t.imported(created, updated));
  const replaced = count(d.replaced);
  if (replaced) add(t.replaced(replaced));
  if (d.to === "all") add(t.toAll(count(d.count) ?? 0));
  if (d.to === "one") add(t.toOne);
  const cancelled = count(d.cancelled);
  if (cancelled) add(t.bookings(cancelled));
  const rules = count(d.rules);
  if (rules) add(t.rules(rules));
  const added = texts(d.added).map((name) => name || t.noName);
  if (added.length) add(t.added(list(added)));
  const removed = texts(d.removed).map((name) => name || t.noName);
  if (removed.length) add(t.removed(list(removed)));
  return lines;
}
