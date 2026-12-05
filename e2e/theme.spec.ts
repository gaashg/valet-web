// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.
import type { Page } from "@playwright/test";

import { he } from "../src/strings/he";

import { E2E_WEB } from "./env";
import { expect, expectAccessible, expectPhoneLayout, loginAs, type Seed, test, tokenFor } from "./fixtures";

/** Pick a theme as a person does: tap its card. The radio inside is visually hidden. */
async function pick(page: Page, theme: keyof typeof he.settings.theme.names): Promise<void> {
  await page.locator("label").filter({ hasText: he.settings.theme.names[theme] }).click();
}

// Design themes (design 11.3, cycle 16): the choice is kept in the profile and in a
// cookie, the server renders it with no flash, and every theme passes WCAG 2.1 AA.

const html = (page: Page) => page.locator("html");

test("the theme is chosen in settings, kept in the profile, and rendered by the server", async ({ browser, page, seed }) => {
  await loginAs(page, seed, "dana", "/settings");
  await expect(html(page)).toHaveAttribute("data-theme", "toy");
  await expect(page.getByRole("group", { name: he.settings.theme.title })).toBeVisible();
  await pick(page, "ticket");
  await expect(page.getByText(he.settings.theme.chosen(he.settings.theme.names.ticket))).toBeVisible();
  await expect(html(page)).toHaveAttribute("data-theme", "ticket");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#2340C8");
  await expectAccessible(page);

  // The server's own HTML, before any script runs: no flash of the other theme.
  const served = await (await page.request.get("/settings")).text();
  expect(served).toContain('data-theme="ticket"');
  expect(served).toContain('content="#2340C8"');

  // Another phone, with no cookie yet: the profile brings the choice.
  const other = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId: "Asia/Jerusalem" });
  const phone = await other.newPage();
  await loginAs(phone, seed, "dana", "/");
  await expect(html(phone)).toHaveAttribute("data-theme", "ticket");
  await expect(phone.getByRole("navigation", { name: he.nav.label })).toBeVisible();

  // Back to the toy car, from that phone.
  await phone.goto("/settings");
  await expect(phone.getByRole("radio", { name: he.settings.theme.names.ticket })).toBeChecked();
  await pick(phone, "toy");
  await expect(html(phone)).toHaveAttribute("data-theme", "toy");
  await other.close();
});

test.describe("saving fails", () => {
  // WebKit can't route a page's requests while a service worker is running.
  test.use({ serviceWorkers: "block" });

  test("the theme stays as it was", async ({ page, seed }) => {
    await page.route("**/api/me/theme", (route) =>
      route.fulfill({ status: 503, contentType: "application/json", body: '{"code":"UNAVAILABLE"}' }),
    );
    await loginAs(page, seed, "dana", "/settings");
    await pick(page, "ticket");
    await expect(page.getByText(he.common.unavailable)).toBeVisible();
    await expect(html(page)).toHaveAttribute("data-theme", "toy");
    await expect(page.getByRole("radio", { name: he.settings.theme.names.toy })).toBeChecked();
  });
});

/** As someone, through the API. */
async function call(page: Page, token: string, method: "post" | "put" | "patch", path: string, data: object) {
  const response = await page.request[method](path, { headers: { authorization: `Bearer ${token}` }, data });
  expect(response.ok(), await response.text()).toBe(true);
  return response;
}

/** Dana parks in Noa's spot now, Avi asks the building for a spot tomorrow evening, and Dana picks the theme. */
async function busyHome(page: Page, seed: Seed, theme: string): Promise<void> {
  const dana = await tokenFor(page, seed, "dana");
  const avi = await tokenFor(page, seed, "avi");
  const search = await page.request.get("/api/search", {
    headers: { authorization: `Bearer ${dana}` },
    params: { start: new Date().toISOString(), end: new Date(Date.now() + 3_600_000).toISOString() },
  });
  const { start, end } = (await search.json()) as { start: string; end: string };
  await call(page, dana, "post", "/api/bookings", { spot_ids: [seed.spots["12"]], start, end });
  // Dana hears requests all day, so the test doesn't depend on the hour it runs.
  await call(page, dana, "patch", "/api/profile/notifications", { request_hours_start: "00:00", request_hours_end: "23:59" });
  const tomorrow = new Date(Date.now() + 26 * 3_600_000);
  tomorrow.setUTCMinutes(0, 0, 0);
  await call(page, avi, "post", "/api/requests", {
    start: tomorrow.toISOString(),
    end: new Date(tomorrow.getTime() + 3 * 3_600_000).toISOString(),
    quantity: 1,
  });
  await call(page, dana, "put", "/api/me/theme", { theme });
}

for (const theme of ["ticket", "seventies", "meter"] as const) {
  test(`the ${theme} theme's screens fit the phone and are accessible`, async ({ page, seed }) => {
    await busyHome(page, seed, theme);
    await loginAs(page, seed, "dana", "/");
    await expect(html(page)).toHaveAttribute("data-theme", theme);

    // Home: the active card in the theme's shape, and the request card.
    const active = page.getByRole("region", { name: he.home.activeLabel });
    await expect(active.getByText(he.spot("12"))).toBeVisible();
    // Every theme draws the same view of the booking (CR-34).
    await expect(active.getByText(new RegExp(`^${he.home.yoursUntil(String.raw`\d\d:\d\d`)}`))).toBeVisible();
    // The meter's dial reads the time left aloud.
    if (theme === "meter") await expect(active.getByRole("img", { name: /^עוד / })).toBeVisible();
    await expect(page.getByRole("button", { name: he.requests.offer })).toBeVisible();
    await expectPhoneLayout(page);
    await expectAccessible(page);

    // A sheet over the cobalt page.
    await active.getByRole("button", { name: he.vacate.button }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press("Escape");

    // Fields, chips and switches on paper.
    await page.getByRole("button", { name: he.home.publish }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press("Escape");

    for (const path of ["/search", "/my-spot", "/history", "/requests", "/notifications", "/settings"]) {
      await page.goto(path);
      await expect(page.getByRole("navigation", { name: he.nav.label })).toBeVisible();
      await expect(page.locator("main").getByRole("heading").first()).toBeVisible();
      await expectPhoneLayout(page);
      await expectAccessible(page);
    }
  });
}
