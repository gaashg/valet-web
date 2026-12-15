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
  cardAt,
  closedText,
  countWord,
  draftFromSearch,
  newRequestHref,
  offerFromSearch,
  myRequestTitle,
  progressText,
  requestTitle,
} from "./requests";

describe("requestTitle", () => {
  it("asks for one spot or for a number of spots", () => {
    expect(requestTitle({ quantity: 1, name: "דנה" })).toBe("אשמח למצוא חנייה - דנה");
    expect(requestTitle({ quantity: 2, name: "דנה" })).toBe("אשמח למצוא 2 חניות - דנה");
  });

  it("names no one on the requester's own request", () => {
    expect(myRequestTitle({ quantity: 1 })).toBe("חנייה אחת");
    expect(myRequestTitle({ quantity: 3 })).toBe("3 חניות");
  });
});

describe("progressText", () => {
  it("counts in words", () => {
    expect(countWord(1)).toBe("אחת");
    expect(countWord(10)).toBe("עשר");
    expect(countWord(11)).toBe("11");
    expect(progressText(1, 2)).toBe("אחת מתוך שתיים");
    expect(progressText(0, 2)).toBe("עוד לא נמצאה חנייה");
  });
});

describe("closedText", () => {
  it("has a line for each way a request ends", () => {
    expect(closedText("filled")).toContain("כל החניות");
    expect(closedText("partial")).toContain("חלק");
    expect(closedText("expired")).toContain("לא נמצאה");
    expect(closedText("cancelled")).toBe("הבקשה בוטלה.");
  });
});

describe("offerFromSearch", () => {
  it("takes only the offer button", () => {
    expect(offerFromSearch("?do=offer")).toBe(true);
    expect(offerFromSearch("?do=book")).toBe(false);
    expect(offerFromSearch("")).toBe(false);
  });
});

describe("the link from search", () => {
  it("round-trips the period and the quantity", () => {
    const href = newRequestHref({ start: "2026-12-11T17:00:00Z", end: "2026-12-11T21:00:00Z", quantity: 2 });
    expect(href.startsWith("/requests/new?")).toBe(true);
    const draft = draftFromSearch(href.slice(href.indexOf("?")));
    expect(draft.start?.toISOString()).toBe("2026-12-11T17:00:00.000Z");
    expect(draft.end?.toISOString()).toBe("2026-12-11T21:00:00.000Z");
    expect(draft.quantity).toBe(2);
  });

  it("drops what doesn't make sense", () => {
    expect(draftFromSearch("?start=yesterday&end=2026-12-11T21:00:00Z&quantity=0")).toEqual({});
    expect(draftFromSearch("?start=2026-12-11T21:00:00Z&end=2026-12-11T17:00:00Z")).toEqual({});
    expect(draftFromSearch("?quantity=50").quantity).toBe(10);
    expect(draftFromSearch("?quantity=1.5")).toEqual({});
  });
});

describe("cardAt", () => {
  it("wraps around the list", () => {
    expect(cardAt([], 0)).toBeNull();
    expect(cardAt(["a", "b", "c"], 0)).toEqual({ item: "a", position: 0 });
    expect(cardAt(["a", "b", "c"], 4)).toEqual({ item: "b", position: 1 });
    expect(cardAt(["a", "b"], 5)).toEqual({ item: "b", position: 1 });
  });
});
