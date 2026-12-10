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
import { expect, expectAccessible, expectPhoneLayout, loginAs, test, tokenFor } from "./fixtures";

test.describe("an owner with nothing published", () => {
  test.use({ freeMinutes: 0 });

  test("publishes two hours, and a neighbour sees the spot", async ({ browser, page, seed, timezoneId }) => {
    await loginAs(page, seed, "noa", "/my-spot");
    await expect(page.getByText(he.mySpot.noWindows)).toBeVisible();
    await expectPhoneLayout(page);
    await expectAccessible(page);

    await page.getByRole("button", { name: he.mySpot.publish }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("heading", { name: he.publish.title })).toBeVisible();
    await sheet.getByRole("radio", { name: he.publish.twoHours }).click();
    // DR-1: the sheet says what neighbours can learn before anything is published.
    await expect(sheet.getByText(he.publish.visibility)).toBeVisible();
    await expectAccessible(page);
    await sheet.getByRole("button", { name: he.publish.submit, exact: true }).click();
    await expect(page.getByText(he.publish.published("12"))).toBeVisible();
    await expect(page.getByText(he.mySpot.noWindows)).toHaveCount(0);

    // Dana, on her own phone, in the same zone as this one (the abroad project, CR-31).
    const other = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId });
    const dana = await other.newPage();
    await loginAs(dana, seed, "dana", "/search");
    // Search opens on three hours (design 11.1.2), so two free hours are part of it.
    const partial = dana.getByRole("region", { name: he.search.partial });
    await expect(partial.getByText(he.spot("12"), { exact: true })).toBeVisible();
    await partial.getByRole("button", { name: he.search.useTime }).click();
    await expect(dana.getByRole("button", { name: new RegExp(he.spot("12")) })).toBeVisible();
    await other.close();
  });

  // Web CR-33 row 1 (design 11.1.6): "לבטל" in the toast takes the publish back.
  test("publishes and undoes it from the toast", async ({ page, seed }) => {
    await loginAs(page, seed, "noa", "/my-spot");
    await page.getByRole("button", { name: he.mySpot.publish }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("radio", { name: he.publish.twoHours }).click();
    await sheet.getByRole("button", { name: he.publish.submit, exact: true }).click();
    const toast = page.getByRole("status").filter({ hasText: he.publish.published("12") });
    await expect(sheet).toBeHidden();
    await expect(page.getByText(he.mySpot.noWindows)).toHaveCount(0);
    await expectAccessible(page);
    await toast.getByRole("button", { name: he.common.undo }).click();
    await expect(page.getByRole("status").filter({ hasText: he.mySpot.publishUndone })).toBeVisible();
    await expect(page.getByText(he.mySpot.noWindows)).toBeVisible();
  });
});

// Web CR-33 row 5 (design 7.5.5): free time ends earlier; the part cut off had a booking,
// so it asks for a reason and cancels it.
test("the owner shortens free time that has a booking in the part cut off", async ({ page, seed }) => {
  // Noa's four free hours began at the last 10-minute slot. Dana books the last hour.
  const slot = 10 * 60_000;
  const start = new Date(Math.floor(Date.now() / slot) * slot);
  const hours = (count: number) => new Date(start.getTime() + count * 3_600_000);
  const token = await tokenFor(page, seed, "dana");
  const booked = await page.request.post("/api/bookings", {
    headers: { authorization: `Bearer ${token}` },
    data: { spot_ids: [seed.spots["12"]], start: hours(3).toISOString(), end: hours(4).toISOString() },
  });
  expect(booked.ok(), await booked.text()).toBe(true);
  const israel = { timeZone: "Asia/Jerusalem" } as const;
  const time = (moment: Date) =>
    moment.toLocaleTimeString("en-GB", { ...israel, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const day = (moment: Date) => moment.toLocaleDateString("en-CA", israel);

  await loginAs(page, seed, "noa", "/my-spot");
  const windows = page.getByRole("region", { name: he.mySpot.windows });
  await windows.getByRole("button", { name: he.mySpot.shorten }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: he.mySpot.shortenTitle })).toBeVisible();
  // It has begun, so only the end moves.
  await expect(sheet.getByText(he.mySpot.shortenStarted)).toBeVisible();
  await expect(sheet.getByLabel(he.mySpot.newStart)).toHaveCount(0);
  if (day(hours(1)) !== day(hours(4))) await sheet.getByRole("radio", { name: he.time.today }).click();
  await sheet.getByLabel(he.mySpot.newEnd).fill(time(start));
  await sheet.getByRole("button", { name: he.mySpot.shorten }).click();
  await expect(sheet.getByRole("alert")).toBeVisible();
  await expectAccessible(page);

  await sheet.getByLabel(he.mySpot.newEnd).fill(time(hours(1)));
  await sheet.getByRole("button", { name: he.mySpot.shorten }).click();
  const reason = page.getByRole("dialog", { name: he.mySpot.withdrawReasonTitle });
  await expect(reason.getByText(he.mySpot.shortenReasonHint)).toBeVisible();
  await reason.getByRole("radio", { name: he.mySpot.reasons.owner_needs_spot }).click();
  await reason.getByRole("button", { name: he.mySpot.reasonConfirm }).click();
  await expect(page.getByRole("status").filter({ hasText: he.mySpot.shortened })).toContainText(
    he.mySpot.cancelledCount(1),
  );
  await expect(windows.getByRole("listitem")).toHaveCount(1);
  await expect(windows.getByRole("listitem")).toContainText(time(hours(1)));
});

test("the owner sees a booking on the spot, with the booker's contact buttons", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/search");
  await page.getByRole("button", { name: new RegExp(he.spot("12")) }).click();
  await page.getByRole("button", { name: he.search.book(1) }).click();
  await page.getByRole("dialog").getByRole("button", { name: he.book.confirm }).click();
  await expect(page.getByText(he.book.doneTitle)).toBeVisible();

  await page.evaluate(() => window.localStorage.removeItem("valet.session"));
  await loginAs(page, seed, "noa", "/my-spot");
  const bookings = page.getByRole("region", { name: he.mySpot.bookings });
  await expect(bookings.getByText("דנה")).toBeVisible();
  await expect(bookings.getByRole("link", { name: he.contact.label(he.contact.whatsapp, "דנה") })).toBeVisible();
  await expectAccessible(page);
});
