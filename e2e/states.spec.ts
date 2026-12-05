// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { he } from "../src/strings/he";

import { expect, expectAccessible, loginAs, test } from "./fixtures";

// Errors and empty screens (cycle 14): what a person sees when the server or the
// network fails, and before there is anything to show.

// WebKit can't route a page's requests while a service worker is running.
test.use({ serviceWorkers: "block" });

/** The list of my bookings, and nothing under it. */
const BOOKINGS = /\/api\/bookings(\?|$)/;

test("no connection to the server: a message and a retry that works", async ({ page, seed }) => {
  // Home needs the person's bookings; without them it can't say what's running.
  await page.route(BOOKINGS, (route) => route.abort("internetdisconnected"));
  await loginAs(page, seed, "dana", "/");
  const alert = page.getByRole("alert").filter({ hasText: he.common.network });
  await expect(alert).toBeVisible();
  await expectAccessible(page);

  await page.unroute(BOOKINGS);
  await alert.getByRole("button", { name: he.common.retry }).click();
  await expect(page.getByRole("link", { name: he.home.find })).toBeVisible();
});

test("home still shows when the free count fails", async ({ page, seed }) => {
  // A building whose longest booking is shorter than home's window answers this (CR-2).
  await page.route("**/api/search**", (route) =>
    route.fulfill({ status: 422, contentType: "application/json", body: '{"code":"BOOKING_TOO_LONG"}' }),
  );
  await loginAs(page, seed, "dana", "/");
  await expect(page.getByRole("link", { name: he.home.find })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(he.home.freeNowUnknown) })).toBeVisible();
  await expect(page.getByRole("button", { name: he.common.retry })).toHaveCount(0);
});

test("the server is down: says so, and the retry works", async ({ page, seed }) => {
  await page.route(BOOKINGS, (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: '{"code":"UNAVAILABLE"}' }),
  );
  await loginAs(page, seed, "dana", "/history");
  const alert = page.getByRole("alert").filter({ hasText: he.common.unavailable });
  await expect(alert).toBeVisible();

  await page.unroute(BOOKINGS);
  await alert.getByRole("button", { name: he.common.retry }).click();
  await expect(page.getByText(he.history.empty)).toBeVisible();
});

// CR-7: a reload that fails keeps the screen, says it may be old, and retries.
test("a failed refresh keeps the screen and offers to try again", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/history");
  await expect(page.getByText(he.history.empty)).toBeVisible();
  const banner = page.getByRole("status").filter({ hasText: he.stale.banner });

  await page.route(BOOKINGS, (route) => route.abort("internetdisconnected"));
  const failed = page.waitForRequest(BOOKINGS);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await failed;
  await expect(banner).toBeVisible();
  await expect(page.getByText(he.history.empty)).toBeVisible();
  await expectAccessible(page);

  await page.unroute(BOOKINGS);
  await banner.getByRole("button", { name: he.common.retry }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.getByText(he.history.empty)).toBeVisible();
});

test("an unexpected server error shows the general message", async ({ page, seed }) => {
  await page.route("**/api/search**", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: '{"code":"INTERNAL"}' }),
  );
  await loginAs(page, seed, "dana", "/search");
  await expect(page.getByRole("alert").filter({ hasText: he.common.genericError })).toBeVisible();
});

test("offline: the banner shows, and goes when the connection is back", async ({ context, page, seed }) => {
  await loginAs(page, seed, "dana", "/");
  await expect(page.getByRole("link", { name: he.home.find })).toBeVisible();
  const banner = page.getByRole("status").filter({ hasText: he.offline.detail });
  await context.setOffline(true);
  await expect(banner).toBeVisible();
  await expectAccessible(page);
  await context.setOffline(false);
  await expect(banner).toHaveCount(0);
});

test("empty screens say what will appear there", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/notifications");
  await expect(page.getByText(he.notifications.empty)).toBeVisible();
  await expectAccessible(page);

  // Dana owns a spot: requests from the building would show here.
  await page.goto("/requests");
  await expect(page.getByText(he.requests.incomingEmpty)).toBeVisible();
  await expectAccessible(page);

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: he.settings.title, exact: true })).toBeVisible();
  await expectAccessible(page);
});

test("someone without a spot sees their own requests, or none", async ({ page, seed }) => {
  await loginAs(page, seed, "avi", "/requests");
  await expect(page.getByText(he.requests.noneMine)).toBeVisible();
  await expectAccessible(page);
});

test("the about page is reachable without an account", async ({ page, seed }) => {
  void seed;
  await page.goto("/welcome");
  await page.getByRole("link", { name: he.about.link }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expectAccessible(page);
});
