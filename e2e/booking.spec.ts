// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { readFile } from "node:fs/promises";

import type { Page } from "@playwright/test";

import { addDays, localDate, localPeriod } from "../src/lib/time";
import { he } from "../src/strings/he";

import { expect, expectAccessible, expectPhoneLayout, loginAs, test, tokenFor } from "./fixtures";

/** Home's "פנויות עכשיו" card, by the name a screen reader says. */
const freeNow = (count: number) => ({ name: he.home.freeNowLabel(count), exact: true });

test("home shows the free spots, fits the phone and is accessible", async ({ page, seed }) => {
  await loginAs(page, seed, "dana");
  const free = page.getByRole("region", freeNow(1));
  await expect(free).toBeVisible();
  await expect(free.getByText(he.spot("12"))).toBeVisible();
  await expect(free.getByRole("button", { name: he.home.bookSpot("12") })).toBeVisible();
  // Residents see "חנייה 12 פנויה", never who owns it (design 6.1).
  await expect(page.getByText("נועה")).toHaveCount(0);
  await expect(page.getByRole("link", { name: he.header.search })).toBeVisible();
  await expect(page.getByRole("navigation", { name: he.nav.label })).toBeVisible();
  await expectPhoneLayout(page);
  await expectAccessible(page);
});

// docs/mockups/home-toy-v3.html: "להזמין" books from now until the spot's free time ends.
test("book a free spot from home, in one tap and a confirm", async ({ page, seed }) => {
  await loginAs(page, seed, "dana");
  await page.getByRole("button", { name: he.home.bookSpot("12") }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText(he.book.oneSpot("12"))).toBeVisible();
  await expectAccessible(page);
  await sheet.getByRole("button", { name: he.book.confirm }).click();
  await expect(sheet.getByText(he.book.doneTitle)).toBeVisible();
  await sheet.getByRole("button", { name: he.book.done }).click();

  await expect(page.getByRole("region", { name: he.home.activeLabel })).toContainText(he.spot("12"));
  await expect(page.getByRole("region", freeNow(0))).toBeVisible();
});

test("search, book, see the owner only after booking, then vacate", async ({ page, seed }) => {
  await loginAs(page, seed, "dana");
  await page.getByRole("link", { name: he.header.search }).click();

  await expect(page.getByRole("heading", { name: he.search.title })).toBeVisible();
  const spot = page.getByRole("button", { name: new RegExp(he.spot("12")) });
  await expect(spot).toBeVisible();
  // Residents see "חנייה 12 פנויה", never who owns it (design 6.1).
  await expect(page.getByText("נועה")).toHaveCount(0);
  await expectPhoneLayout(page);
  await expectAccessible(page);

  await spot.click();
  await expect(spot).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: he.search.book(1) }).click();

  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText(he.book.oneSpot("12"))).toBeVisible();
  await expectAccessible(page);
  await sheet.getByRole("button", { name: he.book.confirm }).click();

  await expect(sheet.getByText(he.book.doneTitle)).toBeVisible();
  await expect(sheet.getByText("נועה")).toBeVisible();
  for (const how of [he.contact.whatsapp, he.contact.sms, he.contact.call]) {
    await expect(sheet.getByRole("link", { name: he.contact.label(how, "נועה") })).toBeVisible();
  }
  await expect(sheet.getByText(he.contact.note)).toBeVisible();
  await expectAccessible(page);
  await sheet.getByRole("button", { name: he.book.done }).click();

  await page.getByRole("link", { name: he.nav.history }).click();
  await expect(page.getByRole("heading", { name: he.history.title })).toBeVisible();
  await expect(page.getByText(he.spot("12")).first()).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("link", { name: he.nav.home }).click();
  const active = page.getByRole("region", { name: he.home.activeLabel });
  await expect(active.getByText(he.spot("12"))).toBeVisible();
  await expectAccessible(page);
  await active.getByRole("button", { name: he.vacate.button }).click();
  await page.getByRole("button", { name: he.vacate.confirmButton }).click();
  await expect(page.getByText(he.vacate.done("12"))).toBeVisible();
  await expect(active).toHaveCount(0);
});

// Web CR-33 row 1 (design 11.1.6): the booking starts now, and the booker takes it back
// at once from the confirmation; the spot is free again.
test("a booking is undone right after it is made", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/search");
  const spot = page.getByRole("button", { name: new RegExp(he.spot("12")) });
  await spot.click();
  await page.getByRole("button", { name: he.search.book(1) }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: he.book.confirm }).click();
  await expect(sheet.getByText(he.book.doneTitle)).toBeVisible();
  await expectAccessible(page);

  await sheet.getByRole("button", { name: he.book.undo(1) }).click();
  await expect(page.getByRole("status").filter({ hasText: he.book.undone(1) })).toBeVisible();
  await expect(sheet).toBeHidden();
  await expect(spot).toBeVisible();
});

// Design 7.6 item 5 (web CR-33 row 3): the confirmation shows the spot on the floor plan,
// and "הוספה ליומן" saves a calendar file with the spot and the times, and no names.
test.describe("the booking confirmation", () => {
  // WebKit can't route a page's requests while a service worker is running.
  test.use({ serviceWorkers: "block" });

  test("shows the spot on the plan and saves it to the calendar", async ({ page, seed }) => {
    const square = (x: number) => [[x, 0.2], [x + 0.2, 0.2], [x + 0.2, 0.6], [x, 0.6]];
    const image = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#ddd"/></svg>')}`;
    // The seed has no plans: answer with one that marks the booked spot.
    await page.route(
      (url) => url.pathname === "/api/bookings/plans",
      (route) => {
        const id = new URL(route.request().url()).searchParams.get("booking_id");
        const spots = [
          { polygon: square(0.1), booking_id: id, number: "12" },
          { polygon: square(0.6), booking_id: null, number: null },
        ];
        return route.fulfill({ json: [{ floor: "-1", width: 400, height: 200, image_url: image, spots }] });
      },
    );
    await loginAs(page, seed, "dana", "/search");
    await page.getByRole("button", { name: new RegExp(he.spot("12")) }).click();
    await page.getByRole("button", { name: he.search.book(1) }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("button", { name: he.book.confirm }).click();

    await expect(sheet.getByRole("img", { name: he.book.planAltOne(he.place.floor("-1"), "12") })).toBeVisible();
    await expectAccessible(page);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      sheet.getByRole("button", { name: he.book.addToCalendar }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("parking-12.ics");
    const file = await readFile(await download.path(), "utf8");
    expect(file).toContain("BEGIN:VEVENT");
    expect(file).toContain(`SUMMARY:${he.book.calendarTitle("12", false)}`);
    expect(file).not.toContain("נועה");
  });
});

// CR-7: an app left open shows what changed meanwhile when it comes back.
test("home shows a booking made on another phone when the app comes back", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/");
  await expect(page.getByRole("region", { name: he.home.freeNow })).toBeVisible();
  const active = page.getByRole("region", { name: he.home.activeLabel });
  await expect(active).toHaveCount(0);

  const token = await tokenFor(page, seed, "dana");
  const search = await page.request.get("/api/search", {
    headers: { authorization: `Bearer ${token}` },
    params: { start: new Date().toISOString(), end: new Date(Date.now() + 3_600_000).toISOString() },
  });
  const { start, end } = (await search.json()) as { start: string; end: string };
  const booked = await page.request.post("/api/bookings", {
    headers: { authorization: `Bearer ${token}` },
    data: { spot_ids: [seed.spots["12"]], start, end },
  });
  expect(booked.ok(), await booked.text()).toBe(true);

  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(active.getByText(he.spot("12"))).toBeVisible();
});

// CR-21: typing a time asks the server once, when the typing stops.
test("search asks once for a time typed in steps", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/search");
  const tomorrow = page.getByRole("radio", { name: he.search.tomorrow });
  const settled = page.waitForResponse(/\/api\/search\?/);
  await tomorrow.click();
  await settled;
  await expect(page.getByRole("button", { name: new RegExp(he.spot("12")) })).toBeVisible();

  const asked: string[] = [];
  page.on("request", (request) => {
    if (/\/api\/search\?/.test(request.url())) asked.push(request.url());
  });
  // The end, typed in steps an hour and a bit after the start: a period the building
  // allows at any hour, so the fields' own check doesn't stop the search.
  const [hours = 0, minutes = 0] = (await page.getByLabel(he.search.from).inputValue()).split(":").map(Number);
  const later = (by: number) => {
    const at = (hours * 60 + minutes + by) % (24 * 60);
    return `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
  };
  const to = page.getByLabel(he.search.to);
  const last = page.waitForResponse(/\/api\/search\?/);
  for (const by of [60, 70, 80, 90]) await to.fill(later(by));
  await last;
  expect(asked).toHaveLength(1);
});

test("a spot booked by someone else a moment ago is reported", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/search");
  const spot = page.getByRole("button", { name: new RegExp(he.spot("12")) });
  await spot.click();
  await page.getByRole("button", { name: he.search.book(1) }).click();

  // Avi books the same spot between Dana's search and her confirmation.
  const token = await tokenFor(page, seed, "avi");
  const search = await page.request.get("/api/search", {
    headers: { authorization: `Bearer ${token}` },
    params: { start: new Date(Date.now()).toISOString(), end: new Date(Date.now() + 3_600_000).toISOString() },
  });
  expect(search.ok()).toBe(true);
  const { start, end } = (await search.json()) as { start: string; end: string };
  const booked = await page.request.post("/api/bookings", {
    headers: { authorization: `Bearer ${token}` },
    data: { spot_ids: [seed.spots["12"]], start, end },
  });
  expect(booked.ok(), await booked.text()).toBe(true);

  await page.getByRole("dialog").getByRole("button", { name: he.book.confirm }).click();
  await expect(page.getByText(he.book.taken("12"))).toBeVisible();
});

test.describe("nothing free", () => {
  test.use({ freeMinutes: 0 });

  test("home and search say so, and offer to ask the neighbours", async ({ page, seed }) => {
    await loginAs(page, seed, "dana");
    const free = page.getByRole("region", freeNow(0));
    await expect(free.getByText(he.home.noneFree)).toBeVisible();
    await expect(free.getByRole("link", { name: he.home.askBuilding })).toHaveAttribute("href", "/requests/new");
    await page.getByRole("link", { name: he.header.search }).click();
    await expect(page.getByText(he.search.empty)).toBeVisible();
    await expect(page.getByRole("link", { name: he.search.sendRequest })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole("link", { name: he.nav.history }).click();
    await expect(page.getByText(he.history.empty)).toBeVisible();
    await expectAccessible(page);
  });
});

// Web CR-33 row 4 (design 11.1.5): "תודה" to the owner, once the booking started.
test("the booker thanks the owner from the history", async ({ page, seed }) => {
  const token = await tokenFor(page, seed, "dana");
  const search = await page.request.get("/api/search", {
    headers: { authorization: `Bearer ${token}` },
    params: { start: new Date().toISOString(), end: new Date(Date.now() + 3_600_000).toISOString() },
  });
  const { start, end } = (await search.json()) as { start: string; end: string };
  const booked = await page.request.post("/api/bookings", {
    headers: { authorization: `Bearer ${token}` },
    data: { spot_ids: [seed.spots["12"]], start, end },
  });
  expect(booked.ok(), await booked.text()).toBe(true);

  await loginAs(page, seed, "dana", "/history");
  const thank = page.getByRole("button", { name: he.history.thankLabel("12") });
  await expectAccessible(page);
  await thank.click();
  await expect(page.getByText(he.history.thankSent)).toBeVisible();
  await expect(page.getByText(he.history.thanked)).toBeVisible();
  await expect(thank).toHaveCount(0);
  await expectAccessible(page);

  // The owner reads it in the notification center, with the booker's first name.
  const owner = await tokenFor(page, seed, "noa");
  const center = await page.request.get("/api/notifications", { headers: { authorization: `Bearer ${owner}` } });
  const { items } = (await center.json()) as { items: { kind: string; title: string }[] };
  expect(items.find((item) => item.kind === "spot_thanks")?.title).toBe("דנה: תודה על חנייה 12!");
});

// CR-19: a notification's button can reach a screen that is already open, through
// the worker's "open" message; the same link twice opens it twice.
test("a notification's link works on the screen already open, and again", async ({ page, seed }) => {
  const token = await tokenFor(page, seed, "dana");
  const search = await page.request.get("/api/search", {
    headers: { authorization: `Bearer ${token}` },
    params: { start: new Date().toISOString(), end: new Date(Date.now() + 3_600_000).toISOString() },
  });
  const { start, end } = (await search.json()) as { start: string; end: string };
  const booked = await page.request.post("/api/bookings", {
    headers: { authorization: `Bearer ${token}` },
    data: { spot_ids: [seed.spots["12"]], start, end },
  });
  expect(booked.ok(), await booked.text()).toBe(true);
  const { bookings } = (await booked.json()) as { bookings: [{ id: string }] };

  await loginAs(page, seed, "dana", "/history");
  await expect(page.getByRole("button", { name: he.vacate.button })).toBeVisible();
  const sheet = page.getByRole("dialog");
  for (let time = 0; time < 2; time++) {
    await page.evaluate(
      (url) => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "open", url } })),
      `/history?booking=${bookings[0].id}&do=vacate`,
    );
    await expect(sheet.getByText(he.vacate.confirm("12"))).toBeVisible();
    await expect(page).toHaveURL(/\/history$/);
    await sheet.getByRole("button", { name: he.common.cancel }).click();
    await expect(sheet).toHaveCount(0);
  }
});

// CR-20: a screen left open past midnight. The page's clock starts the night before
// real time, so the session's token stays valid, and moves 20 minutes past midnight.
test.describe("search left open past midnight", () => {
  const today = localDate(new Date());
  const night = localPeriod(addDays(today, -1), "23:50", "23:59").start;
  /** The next search the screen sends for a period starting at `start`. */
  const searchFrom = (page: Page, start: Date) =>
    page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === "/api/search" && url.searchParams.get("start") === start.toISOString();
    });

  test.beforeEach(async ({ page, seed }) => {
    await page.clock.install({ time: night });
    await loginAs(page, seed, "dana", "/search");
    await expect(page.getByLabel(he.search.from)).toHaveValue("23:50");
    await expect(page.getByRole("radio", { name: he.search.today })).toBeChecked();
  });

  test("fields nobody changed move to the new day", async ({ page }) => {
    const asked = searchFrom(page, localPeriod(today, "00:10", "03:10").start);
    await page.clock.fastForward("20:00");
    await expect(page.getByLabel(he.search.from)).toHaveValue("00:10");
    await expect(page.getByRole("radio", { name: he.search.today })).toBeChecked();
    await asked;
  });

  test("changed fields stay, and 'today' is the new day", async ({ page }) => {
    await page.getByLabel(he.search.to).fill("04:00");
    const asked = searchFrom(page, localPeriod(today, "23:50", "04:00").start);
    await page.clock.fastForward("20:00");
    await expect(page.getByLabel(he.search.from)).toHaveValue("23:50");
    await expect(page.getByLabel(he.search.to)).toHaveValue("04:00");
    await asked;
  });
});
