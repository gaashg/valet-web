// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { he } from "../src/strings/he";

import { E2E_WEB } from "./env";
import { expect, expectAccessible, expectPhoneLayout, loginAs, open, test } from "./fixtures";

test("a guest opens the link without an account, parks and vacates", async ({ browser, page, seed, timezoneId }) => {
  await loginAs(page, seed, "dana", "/search");
  await page.getByRole("button", { name: new RegExp(he.spot("12")) }).click();
  await page.getByRole("button", { name: he.search.book(1) }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel(he.book.forGuest).check();
  await sheet.getByRole("button", { name: he.book.confirm }).click();

  await expect(sheet.getByText(he.book.doneTitle)).toBeVisible();
  await sheet.getByRole("button", { name: he.guests.share }).click();

  // The share panel shows the message, with the link in it.
  const text = page.getByRole("dialog").getByText(/\/g#/);
  await expect(text).toBeVisible();
  await expectAccessible(page);
  const message = (await text.textContent()) ?? "";
  const link = /https?:\/\/\S+\/g#\S+/.exec(message)?.[0];
  expect(link, "a guest link in the message").toBeTruthy();

  // The guest's phone: no session, in the same zone as this one (the abroad project, CR-31).
  const context = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId });
  const guest = await context.newPage();
  await guest.goto(link!);
  await expect(guest.getByText(he.guests.titleOne)).toBeVisible();
  await expect(guest.getByText(he.guests.bookedBy("דנה"))).toBeVisible();
  await expectPhoneLayout(guest);
  await expectAccessible(guest);

  await guest.getByRole("button", { name: he.guests.park }).click();
  await guest.getByRole("button", { name: he.guests.parkConfirm }).click();
  await expect(guest.getByText(he.guests.parked("12"))).toBeVisible();

  // The same link on another phone, once the spot is in use: no spot, plan or name (DR-17).
  const other = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId });
  const stranger = await other.newPage();
  await stranger.goto(link!);
  await expect(stranger.getByText(he.guests.inUse)).toBeVisible();
  await expect(stranger.getByText(he.guests.bookedBy("דנה"))).toHaveCount(0);
  await expectAccessible(stranger);
  await other.close();

  await guest.getByRole("button", { name: he.vacate.button }).click();
  await guest.getByRole("button", { name: he.vacate.confirmButton }).click();
  await expect(guest.getByText(he.guests.released)).toBeVisible();
  await expectAccessible(guest);
  await context.close();
});

test("a broken guest link says it is no longer valid", async ({ page, seed }) => {
  void seed;
  await page.goto("/g#not-a-real-token");
  await expect(page.getByText(he.guests.invalid)).toBeVisible();
  await expectAccessible(page);
});

// CR-26: a phone shows no focus ring after a tap, so the card tapped on the plan is marked.
test.describe("the guest page's plan", () => {
  // WebKit can't route a page's requests while a service worker is running.
  test.use({ serviceWorkers: "block", hasTouch: true });

  test("tapping a spot on the plan marks its card", async ({ page, seed }) => {
    void seed;
    const spot = (bookingId: string, number: string) => ({
      booking_id: bookingId,
      number,
      floor: "-1",
      entrance: null,
      start: new Date().toISOString(),
      end: new Date(Date.now() + 3 * 3_600_000).toISOString(),
      state: "free",
      claimed_at: null,
      can_vacate: false,
    });
    const square = (x: number) => [[x, 0.2], [x + 0.2, 0.2], [x + 0.2, 0.6], [x, 0.6]];
    const image = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#ddd"/></svg>')}`;
    const view = {
      released: false,
      building: "בניין הבדיקות",
      booker: "דנה",
      instructions: "",
      address: "",
      spots: [spot("b-1", "3"), spot("b-2", "4")],
      plans: [
        {
          floor: "-1",
          width: 400,
          height: 200,
          image_url: image,
          spots: [
            { polygon: square(0.1), booking_id: "b-1", number: "3" },
            { polygon: square(0.6), booking_id: "b-2", number: "4" },
          ],
        },
      ],
    };
    await page.route("**/api/pass/view", (route) => route.fulfill({ json: view }));
    await page.goto(`/g#${"a".repeat(22)}`);

    const card = page.locator("#spot-b-2");
    await expect(card).toBeVisible();
    const outline = () => card.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(await outline()).toBe("none");
    // The plan's number button; the card's own buttons say what they do.
    await page.getByRole("button", { name: new RegExp(`^${he.guests.spotLine("4", "", "")} ·`) }).tap();
    await expect.poll(outline).toBe("solid");
    await expect(card).toBeFocused();
    await expect.poll(outline, { timeout: 8_000 }).toBe("none");
  });
});

test("the admin logs in with the second step and approves a pending resident", async ({ page, seed }) => {
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(seed.people.avi);
  await page.getByLabel(he.fields.password).fill(seed.password);
  await page.getByRole("button", { name: he.login.submit }).click();
  await page.getByLabel(he.fields.mfaCode).fill(seed.totp);
  await expectAccessible(page);
  await page.getByRole("button", { name: he.login.mfaSubmit }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/admin");
  await expect(page.getByText(he.admin.dashboard.pending)).toBeVisible();
  await expectPhoneLayout(page);
  await expectAccessible(page);

  await page.getByRole("navigation", { name: he.admin.nav.label }).getByRole("link", { name: he.admin.nav.members }).click();
  const ron = page.getByRole("listitem").filter({ hasText: "רון" });
  await expect(ron.getByText(he.admin.members.status.pending)).toBeVisible();
  await expectAccessible(page);
  // Web CR-33 row 6: the list filtered by status, each choice with its count.
  const filter = (label: string) => page.getByRole("radio", { name: new RegExp(`^${label} \\(`) });
  await filter(he.admin.members.status.pending).click();
  await expect(page.getByRole("listitem").filter({ hasText: "דנה" })).toHaveCount(0);
  await expectAccessible(page);
  await ron.getByRole("button", { name: he.admin.members.actions.approve }).click();
  await expect(page.getByText(he.admin.members.done.approve)).toBeVisible();
  await expect(page.getByText(he.admin.members.noneInFilter)).toBeVisible();
  await filter(he.admin.members.filterOption("all", 0).split(" (")[0]!).click();
  await expect(ron.getByText(he.admin.members.status.active)).toBeVisible();
});

test.describe("a new spot whose residents fail to save", () => {
  // WebKit can't route a page's requests while a service worker is running.
  test.use({ serviceWorkers: "block" });

  // CR-13: saving again edits the spot it made, not "the number is taken".
  test("saving again assigns them, and the spot is there once", async ({ page, seed }) => {
    await loginAs(page, seed, "avi", "/admin/spots");
    let failures = 1;
    await page.route(/\/api\/admin\/spots\/[^/]+\/residents$/, async (route) => {
      if (failures-- > 0) {
        await route.fulfill({ status: 503, contentType: "application/json", body: '{"code":"UNAVAILABLE"}' });
      } else {
        await route.continue();
      }
    });

    await page.getByRole("button", { name: he.admin.spots.add }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel(he.admin.spots.number).fill("30");
    await sheet.getByRole("button", { name: /דנה/ }).click();
    await sheet.getByRole("button", { name: he.common.save }).click();
    await expect(sheet.getByText(he.admin.spots.residentsFailed)).toBeVisible();

    await sheet.getByRole("button", { name: he.common.save }).click();
    await expect(page.getByText(he.admin.spots.created)).toBeVisible();
    await expect(sheet).toHaveCount(0);
    const spot = page.getByRole("listitem").filter({ hasText: he.spot("30") });
    await expect(spot).toHaveCount(1);
    await expect(spot).toContainText("דנה");
  });
});

test("a resident who isn't an admin is kept out of the admin screens", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/admin");
  await expect(page.getByText(he.admin.notAdmin)).toBeVisible();
  await expect(page.getByText("נועה")).toHaveCount(0);
});
