// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { beforeEach, describe, expect, it } from "vitest";

import { installBrowserStorage } from "@/test/storage";

import {
  deviceToken,
  forgetLinkToken,
  inviteText,
  isToken,
  keepDeviceToken,
  keepLinkToken,
  newVisit,
  PLAN_REFRESH_MS,
  viewAnswered,
  viewFlags,
  linkPlan,
  linkToken,
  linkUrl,
  navigationLinks,
  reminderText,
  shareGroup,
  tokenFromHash,
} from "./guests";

const TOKEN = "AbCdEfGhIjKlMnOpQrSt_-";
const OTHER = "ZyXwVuTsRqPoNmLkJiHg01";
const now = new Date("2026-12-10T15:00:00Z"); // 17:00 in Israel

type Row = {
  id: string;
  number: string;
  start: string;
  end: string;
  for_guest: boolean;
  status: "confirmed" | "active" | "overstay" | "completed" | "cancelled";
  guest_pass_id: string | null;
};

function row(fields: Partial<Row>): Row {
  return {
    id: "b1",
    number: "12",
    start: "2026-12-10T17:00:00Z",
    end: "2026-12-10T21:00:00Z",
    for_guest: true,
    status: "confirmed",
    guest_pass_id: null,
    ...fields,
  };
}

beforeEach(() => {
  installBrowserStorage();
});

describe("tokens", () => {
  it("accepts only the server's token shape", () => {
    expect(isToken(TOKEN)).toBe(true);
    expect(isToken("short")).toBe(false);
    expect(isToken(`${TOKEN}x`)).toBe(false);
    expect(isToken("AbCdEfGhIjKlMnOpQrSt/+")).toBe(false);
    expect(isToken(null)).toBe(false);
  });

  it("reads the token after #", () => {
    expect(tokenFromHash(`#${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromHash(TOKEN)).toBe(TOKEN);
    expect(tokenFromHash("")).toBeNull();
    expect(tokenFromHash("#nope")).toBeNull();
  });

  it("puts the token after #, which browsers never send to a server", () => {
    expect(linkUrl(TOKEN, "https://example.test")).toBe(`https://example.test/g#${TOKEN}`);
  });

  it("keeps my link tokens until they expire, and drops expired ones on the next save", () => {
    keepLinkToken("p1", TOKEN, "2026-12-10T21:30:00Z", now);
    expect(linkToken("p1", now)).toBe(TOKEN);
    expect(linkToken("p1", new Date("2026-12-10T21:30:00Z"))).toBeNull();
    expect(linkToken("p2", now)).toBeNull();

    keepLinkToken("p2", OTHER, "2026-12-11T21:30:00Z", new Date("2026-12-11T00:00:00Z"));
    expect(JSON.parse(localStorage.getItem("valet.guestLinks")!)).toEqual({
      p2: { token: OTHER, expires: "2026-12-11T21:30:00Z" },
    });

    forgetLinkToken("p2");
    expect(linkToken("p2", now)).toBeNull();
  });

  it("survives a broken store", () => {
    localStorage.setItem("valet.guestLinks", "{not json");
    expect(linkToken("p1", now)).toBeNull();
    keepLinkToken("p1", TOKEN, "2026-12-10T21:30:00Z", now);
    expect(linkToken("p1", now)).toBe(TOKEN);
  });

  it("keeps the guest's device token", () => {
    expect(deviceToken()).toBeNull();
    keepDeviceToken(TOKEN);
    expect(deviceToken()).toBe(TOKEN);
    localStorage.setItem("valet.guestDevice", "tampered");
    expect(deviceToken()).toBeNull();
  });
});

describe("linkPlan", () => {
  it("makes a link for bookings that have none", () => {
    expect(linkPlan([row({}), row({ id: "b2" })], now)).toEqual({ kind: "create" });
  });

  it("reuses a link this browser made", () => {
    keepLinkToken("p1", TOKEN, "2026-12-10T21:30:00Z", now);
    expect(linkPlan([row({ guest_pass_id: "p1" })], now)).toEqual({ kind: "reuse", passId: "p1", token: TOKEN });
  });

  it("asks before replacing a link made elsewhere, or a mix of links", () => {
    expect(linkPlan([row({ guest_pass_id: "p1" })], now)).toEqual({ kind: "replace" });
    keepLinkToken("p1", TOKEN, "2026-12-10T21:30:00Z", now);
    expect(linkPlan([row({ guest_pass_id: "p1" }), row({ id: "b2" })], now)).toEqual({ kind: "replace" });
  });
});

describe("shareGroup", () => {
  it("puts my other guest bookings for the same time, without a link, in one link", () => {
    const one = row({});
    const same = row({ id: "b2", number: "7" });
    const later = row({ id: "b3", start: "2026-12-10T18:00:00Z" });
    const mineOnly = row({ id: "b4", for_guest: false });
    const done = row({ id: "b5", status: "completed" });
    const linked = row({ id: "b6", guest_pass_id: "p9" });
    expect(shareGroup(one, [one, same, later, mineOnly, done, linked]).map((b) => b.id)).toEqual(["b1", "b2"]);
  });

  it("keeps a link's bookings together", () => {
    const one = row({ guest_pass_id: "p1" });
    const sibling = row({ id: "b2", guest_pass_id: "p1", start: "2026-12-10T18:00:00Z" });
    const unlinked = row({ id: "b3" });
    const cancelled = row({ id: "b4", guest_pass_id: "p1", status: "cancelled" });
    expect(shareGroup(one, [unlinked, one, sibling, cancelled]).map((b) => b.id)).toEqual(["b1", "b2"]);
  });
});

describe("messages", () => {
  const url = `https://example.test/g#${TOKEN}`;

  it("invites to one spot or several", () => {
    expect(inviteText([row({})], url, now)).toBe(`שמרתי לך את חנייה 12, היום, 19:00–23:00. השרטוט והוראות ההגעה כאן:\n${url}`);
    expect(inviteText([row({}), row({ id: "b2", number: "7" })], url, now)).toContain("את חניות 12, 7, היום");
  });

  it("reminds of the latest end", () => {
    const text = reminderText([row({}), row({ id: "b2", number: "7", end: "2026-12-10T22:00:00Z" })], url);
    expect(text).toBe(`תזכורת: צריך לפנות את חניות 12, 7 עד 00:00. אחרי היציאה, אפשר לסמן "פיניתי" בדף:\n${url}`);
  });

  it("opens navigation to the building's address", () => {
    expect(navigationLinks("הרצל 1, תל אביב")).toEqual({
      waze: "https://waze.com/ul?q=%D7%94%D7%A8%D7%A6%D7%9C%201%2C%20%D7%AA%D7%9C%20%D7%90%D7%91%D7%99%D7%91&navigate=yes",
      maps: "https://www.google.com/maps/dir/?api=1&destination=%D7%94%D7%A8%D7%A6%D7%9C%201%2C%20%D7%AA%D7%9C%20%D7%90%D7%91%D7%99%D7%91",
    });
  });
});

describe("the guest page's visit (CR-18)", () => {
  const TOKEN = "a".repeat(22);
  const OK = { ok: true as const, data: { released: false } };

  it("counts one visit, and asks for the plans only when they are about to expire", () => {
    const visit = newVisit();
    const first = viewFlags(visit, TOKEN, PLAN_REFRESH_MS + 1);
    expect(first).toEqual({ opened: true, plans: true });
    expect(viewAnswered(visit, TOKEN, first, OK, PLAN_REFRESH_MS + 1)).toBe(true);

    // A refresh after a failed claim, a minute later: not a visit, and no new plans.
    const again = viewFlags(visit, TOKEN, PLAN_REFRESH_MS + 60_000);
    expect(again).toEqual({ opened: false, plans: false });

    expect(viewFlags(visit, TOKEN, 2 * PLAN_REFRESH_MS + 2).plans).toBe(true);
  });

  it("keeps asking to count the visit until an answer arrives", () => {
    const visit = newVisit();
    const flags = viewFlags(visit, TOKEN, PLAN_REFRESH_MS + 1);
    viewAnswered(visit, TOKEN, flags, { ok: false, code: "NETWORK" }, PLAN_REFRESH_MS + 1);
    expect(viewFlags(visit, TOKEN, PLAN_REFRESH_MS + 2)).toEqual({ opened: true, plans: true });
    expect(visit.stopped).toBe(false);
  });

  it("starts over for another link, and drops the old link's answer", () => {
    const visit = newVisit();
    const flags = viewFlags(visit, TOKEN, PLAN_REFRESH_MS + 1);
    viewAnswered(visit, TOKEN, flags, OK, PLAN_REFRESH_MS + 1);
    const other = "b".repeat(22);
    expect(viewFlags(visit, other, PLAN_REFRESH_MS + 2)).toEqual({ opened: true, plans: true });
    expect(viewAnswered(visit, TOKEN, flags, OK, PLAN_REFRESH_MS + 3)).toBe(false);
  });

  it("stops polling a released link or one that no longer works", () => {
    const released = newVisit();
    const flags = viewFlags(released, TOKEN, 0);
    viewAnswered(released, TOKEN, flags, { ok: true, data: { released: true } }, 0);
    expect(released.stopped).toBe(true);

    const invalid = newVisit();
    viewAnswered(invalid, TOKEN, viewFlags(invalid, TOKEN, 0), { ok: false, code: "PASS_INVALID" }, 0);
    expect(invalid.stopped).toBe(true);
  });
});
