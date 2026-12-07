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
import { expect, expectAccessible, expectPhoneLayout, loginAs, test } from "./fixtures";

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
