// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { answerFromSearch, bookingLinkFromSearch, timelineText, type TimelineItem } from "./occupied";

const at = "2026-12-10T16:42:00Z"; // 18:42 in Israel

function item(fields: Partial<TimelineItem>): TimelineItem {
  return { at, type: "reported", ...fields } as TimelineItem;
}

describe("timelineText", () => {
  it("says whom the report went to, and whether their booking ended", () => {
    expect(timelineText(item({ type: "sent_booker", name: "יוסי", end: "2026-12-10T16:30:00Z" }))).toBe(
      "נשלח ליוסי (ההזמנה הסתיימה ב-18:30)",
    );
    expect(timelineText(item({ type: "sent_booker", name: "יוסי", end: "2026-12-10T17:00:00Z" }))).toBe(
      "נשלח ליוסי (ההזמנה עד 19:00)",
    );
  });

  it("shows answers and the broadcast", () => {
    expect(timelineText(item({ type: "answer", name: "יוסי", answer: "coming" }))).toBe("יוסי: מפנה תוך 5 דקות");
    expect(timelineText(item({ type: "answer", name: "יוסי", answer: "not_me" }))).toBe("יוסי: זה לא אני");
    expect(timelineText(item({ type: "broadcast", reason: "not_me", count: 12 }))).toBe(
      "ההודעה נשלחה לכל הדיירים בבניין (12).",
    );
    expect(timelineText(item({ type: "broadcast", reason: "no_booking", count: 3 }))).toContain("אין הזמנה פעילה");
  });
});

describe("answerFromSearch", () => {
  it("takes only the two answers", () => {
    expect(answerFromSearch("?answer=coming")).toBe("coming");
    expect(answerFromSearch("?answer=not_me")).toBe("not_me");
    expect(answerFromSearch("?answer=resolve")).toBeNull();
    expect(answerFromSearch("")).toBeNull();
  });
});

describe("bookingLinkFromSearch", () => {
  const id = "0b7e7a52-3c1f-4d7e-9b51-2f4a1c9e8d10";

  it("reads a booking and an action", () => {
    expect(bookingLinkFromSearch(`?booking=${id}&do=vacate`)).toEqual({ booking: id, action: "vacate" });
    expect(bookingLinkFromSearch(`?booking=${id}&do=contact`)).toEqual({ booking: id, action: "contact" });
    expect(bookingLinkFromSearch(`?booking=${id}&do=remind`)).toEqual({ booking: id, action: "remind" });
  });

  it("ignores anything else", () => {
    expect(bookingLinkFromSearch(`?booking=${id}&do=cancel`)).toBeNull();
    expect(bookingLinkFromSearch("?booking=../admin&do=vacate")).toBeNull();
    expect(bookingLinkFromSearch("")).toBeNull();
  });
});
