// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { actionLabel, actorLabel, auditDetails, logWhen, type AuditEntry } from "./audit";

// Thursday 2026-12-10, 08:00 in Israel.
const now = new Date("2026-12-10T06:00:00Z");

function entry(action: string, details: Record<string, unknown> = {}, extra: Partial<AuditEntry> = {}): AuditEntry {
  return { id: 1, at: "2026-12-10T05:00:00Z", action, actor: "נועה לוי", by_system: false, subject: null, details, ...extra };
}

describe("labels", () => {
  it("names known actions and shows unknown ones as they are", () => {
    expect(actionLabel("member.left")).toBe("הסרה מהבניין");
    expect(actionLabel("message.send")).toBe("הודעה לדיירים");
    expect(actionLabel("something.new")).toBe("something.new");
    expect(actionLabel("toString")).toBe("toString");
  });

  it("tells the system and deleted accounts apart", () => {
    expect(actorLabel(entry("spot.add"))).toBe("נועה לוי");
    expect(actorLabel(entry("spot.released", {}, { actor: null, by_system: true }))).toBe("המערכת");
    expect(actorLabel(entry("spot.add", {}, { actor: null }))).toBe("חשבון שנמחק");
  });

  it("adds the year only for another year", () => {
    expect(logWhen("2026-12-10T05:00:00Z", now)).toBe("07:00");
    expect(logWhen("2025-12-20T10:00:00Z", now)).toBe("20.12.2025, 12:00");
  });
});

describe("auditDetails", () => {
  it("shows the building's saved name", () => {
    expect(actionLabel("building.name")).toBe("שם הבניין");
    expect(auditDetails(entry("building.name", { building_name: "הרצל 12" }))).toEqual(["השם: הרצל 12"]);
  });

  it("explains a resident who left", () => {
    const details = { reason: "replaced", bookings: 2, links: 1, requests: 0, spots: ["12"] };
    expect(auditDetails(entry("member.left", details))).toEqual([
      "דייר מחליף הצטרף",
      "2 הזמנות בוטלו",
      "קישור אורח אחד הופסק",
      "נשארו בלי דיירים: 12",
    ]);
  });

  it("explains a resident who deleted their account", () => {
    const details = { reason: "deleted", bookings: 0, links: 0, requests: 1, spots: [] };
    expect(auditDetails(entry("member.left", details, { actor: null }))).toEqual(["החשבון נמחק", "בקשה אחת נסגרה"]);
  });

  it("explains a cancelled booking", () => {
    expect(auditDetails(entry("booking.cancel", { by: "admin", reason: "maintenance" }))).toEqual([
      "בוטל על ידי ועד הבית",
      "תחזוקה בחניון",
    ]);
  });

  it("says which spot and day an admin looked at", () => {
    expect(actionLabel("booking.list")).toBe("צפייה בהזמנות של חנייה");
    expect(auditDetails(entry("booking.list", { number: "7", date: "2026-12-05" }))).toEqual(["חנייה 7", "ליום 5.12.2026"]);
    expect(auditDetails(entry("booking.list", { number: "7", date: "tomorrow" }))).toEqual(["חנייה 7"]);
  });

  it("explains a message without its text", () => {
    expect(auditDetails(entry("message.send", { to: "all", count: 14 }))).toEqual(["לכל הבניין: 14 דיירים"]);
    expect(auditDetails(entry("message.send", { to: "one", count: 1 }))).toEqual(["לדייר אחד"]);
  });

  it("names changed settings and spot fields", () => {
    expect(auditDetails(entry("building.settings", { fields: ["max_days_ahead", "unknown_key"] }))).toEqual([
      "שונו: כמה ימים קדימה אפשר להזמין, unknown_key",
    ]);
    expect(auditDetails(entry("spot.edit", { fields: ["floor", "notes"] }))).toEqual(["שונו: קומה, הערות"]);
  });

  it("lists spots, marks, imports and residents", () => {
    expect(auditDetails(entry("invite.create", { kind: "replace", spots: ["7", "12"] }))).toEqual([
      "דייר מחליף",
      "חניות: 7, 12",
    ]);
    expect(auditDetails(entry("map.positions", { spots: 9 }))).toEqual(["9 חניות מסומנות"]);
    expect(auditDetails(entry("spot.import", { created: 3, updated: 1 }))).toEqual(["3 נוספו, 1 עודכנו"]);
    expect(auditDetails(entry("spot.residents", { added: ["דנה כהן"], removed: [""] }))).toEqual([
      "נוספו: דנה כהן",
      "הוסרו: בלי שם",
    ]);
    expect(auditDetails(entry("spot.released", { number: "12", cancelled: 1, rules: 2 }))).toEqual([
      "חנייה 12",
      "הזמנה אחת בוטלה",
      "2 תבניות קבועות נמחקו",
    ]);
  });

  it("ignores values of the wrong type", () => {
    expect(auditDetails(entry("map.positions", { spots: "many" }))).toEqual([]);
    expect(auditDetails(entry("member.left", { reason: 5, bookings: "2" }))).toEqual([]);
  });
});
