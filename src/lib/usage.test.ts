// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import {
  largestTables,
  megabytes,
  meters,
  tickHadFailures,
  tickIsStale,
  type Usage,
} from "./usage";

const MB = 1024 * 1024;
const usage: Usage = {
  database_bytes: 12.34 * MB,
  database_limit_bytes: 500 * MB,
  database_alert_bytes: 300 * MB,
  largest_tables: [
    { name: "notifications", bytes: 3.5 * MB },
    { name: "auth.users", bytes: 0.25 * MB },
  ],
  storage_bytes: null,
  storage_limit_bytes: 1024 * MB,
  active_users: 45_000,
  active_users_limit: 50_000,
  emails_today: 3,
  emails_limit: 400,
  last_tick: "2026-12-10T05:58:00Z",
  last_ok_tick: "2026-12-10T05:58:00Z",
  notifications_failed: 0,
  notifications_retrying: 0,
};

describe("usage", () => {
  it("shows bytes as megabytes", () => {
    expect(megabytes(12.34 * MB)).toBe("12.3 MB");
  });

  it("builds a meter for each free tier, warning near the limit", () => {
    const [database, storage, users, emails] = meters(usage);
    expect(database).toMatchObject({
      text: "12.3 MB מתוך 500 MB",
      near: false,
    });
    expect(database!.share).toBeCloseTo(12.34 / 500);
    expect(storage).toEqual({
      label: "קבצים (שרטוטים)",
      text: "לא ידוע כאן",
      share: null,
      near: false,
    });
    expect(users).toMatchObject({ share: 0.9, near: true });
    expect(emails).toMatchObject({ text: "3 מתוך 400", near: false });
  });

  it("warns about the database from the line where the system admin is told", () => {
    const at = (used: number) =>
      meters({ ...usage, database_bytes: used * MB })[0]!.near;
    expect(at(299)).toBe(false);
    expect(at(300)).toBe(true);
  });

  it("lists the largest tables in megabytes, or nothing when unread", () => {
    expect(largestTables(usage)).toEqual([
      { name: "notifications", size: "3.5 MB" },
      { name: "auth.users", size: "0.3 MB" },
    ]);
    expect(largestTables({ ...usage, largest_tables: null })).toBeNull();
  });

  it("caps the share at the limit", () => {
    expect(meters({ ...usage, emails_today: 900 })[3]).toMatchObject({
      share: 1,
      near: true,
    });
  });

  it("finds a scheduler that stopped", () => {
    const now = new Date("2026-12-10T06:00:00Z");
    expect(tickIsStale("2026-12-10T05:58:00Z", now)).toBe(false);
    expect(tickIsStale("2026-12-10T05:44:00Z", now)).toBe(true);
    expect(tickIsStale(null, now)).toBe(true);
  });

  it("finds a scheduler whose jobs fail", () => {
    expect(
      tickHadFailures("2026-12-10T05:58:00Z", "2026-12-10T05:58:00Z"),
    ).toBe(false);
    expect(
      tickHadFailures("2026-12-10T05:58:00Z", "2026-12-10T05:23:00Z"),
    ).toBe(true);
    expect(tickHadFailures("2026-12-10T05:58:00Z", null)).toBe(true);
    expect(tickHadFailures(null, null)).toBe(false);
  });
});
