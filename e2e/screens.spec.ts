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
import { expect, expectAccessible, expectPhoneLayout, loginAs, open, type Seed, test, tokenFor } from "./fixtures";
import type { Page } from "@playwright/test";

// The screens the flow specs don't reach: the admin's, a suspended resident's, a
// request between neighbours (design 7.9), and the profile sheet.

async function loginAsAdmin(page: Page, seed: Seed): Promise<void> {
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(seed.people.avi);
  await page.getByLabel(he.fields.password).fill(seed.password);
  await page.getByRole("button", { name: he.login.submit }).click();
  await page.getByLabel(he.fields.mfaCode).fill(seed.totp);
  await page.getByRole("button", { name: he.login.mfaSubmit }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("the admin screens fit the phone and are accessible", async ({ page, seed }) => {
  await loginAsAdmin(page, seed);
  await page.goto("/admin");
  const nav = page.getByRole("navigation", { name: he.admin.nav.label });
  const screens = [
    [he.admin.nav.spots, he.admin.spots.title],
    [he.admin.nav.maps, he.admin.maps.title],
    [he.admin.nav.messages, he.admin.messages.title],
    [he.admin.nav.settings, he.admin.settings.title],
  ] as const;
  for (const [link, title] of screens) {
    await nav.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expectPhoneLayout(page);
    await expectAccessible(page);
  }

  await page.goto("/admin/settings/log");
  await expect(page.getByRole("heading", { name: he.admin.log.title, exact: true })).toBeVisible();
  await expectAccessible(page);
});

test("a suspended resident sees why, and nothing of the building", async ({ browser, page, seed }) => {
  await loginAsAdmin(page, seed);
  await page.goto("/admin/members");
  const noa = page.getByRole("listitem").filter({ hasText: "נועה" });
  await noa.getByRole("button", { name: he.admin.members.actions.suspend }).click();
  await page.getByRole("button", { name: he.common.confirm }).click();
  await expect(page.getByText(he.admin.members.done.suspend)).toBeVisible();

  const other = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId: "Asia/Jerusalem" });
  const phone = await other.newPage();
  await loginAs(phone, seed, "noa", "/search");
  await expect(phone).toHaveURL(/\/inactive$/);
  await expect(phone.getByRole("heading", { name: he.inactive.title })).toBeVisible();
  await expectAccessible(phone);
  await other.close();
});

// CR-12: only the system admin changes another admin, so the row offers nothing.
test("another admin's row has no actions, and says who can change it", async ({ page, seed }) => {
  await loginAsAdmin(page, seed);
  await page.goto("/admin/members");
  const dana = page.getByRole("listitem").filter({ hasText: "דנה" });
  await dana.getByRole("button", { name: he.admin.members.actions.make_admin }).click();
  await page.getByRole("button", { name: he.common.confirm }).click();
  await expect(page.getByText(he.admin.members.done.make_admin)).toBeVisible();

  await expect(dana.getByText(he.admin.members.adminNote)).toBeVisible();
  await expect(dana.getByRole("button")).toHaveCount(0);
  await expectAccessible(page);
});

// CR-16: the invite link is shown once, so it isn't lost to a stray Escape or tap.
test("an invite link stays until it is sent, or the admin confirms leaving it", async ({ page, seed }) => {
  await loginAsAdmin(page, seed);
  await page.goto("/admin/members");
  await page.getByRole("button", { name: he.admin.members.invite }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: he.admin.invite.create }).click();
  const link = sheet.getByText(/\/invite#/);
  await expect(link).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(link).toBeVisible();

  await sheet.getByRole("button", { name: he.admin.invite.finished }).click();
  await expect(sheet.getByText(he.admin.invite.leaveQuestion)).toBeVisible();
  await expectAccessible(page);
  await sheet.getByRole("button", { name: he.admin.invite.stay }).click();
  await expect(link).toBeVisible();

  await sheet.getByRole("button", { name: he.admin.invite.finished }).click();
  await sheet.getByRole("button", { name: he.admin.invite.leaveClose }).click();
  await expect(sheet).toHaveCount(0);
});

// CR-8: suspended while the app is open, the next screen says why, not "something went wrong".
test("a resident suspended while the app is open is sent to the inactive screen", async ({ browser, page, seed }) => {
  const other = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId: "Asia/Jerusalem" });
  const phone = await other.newPage();
  await loginAs(phone, seed, "noa", "/");
  await expect(phone.getByText(he.header.hello("נועה"))).toBeVisible();

  await loginAsAdmin(page, seed);
  await page.goto("/admin/members");
  const noa = page.getByRole("listitem").filter({ hasText: "נועה" });
  await noa.getByRole("button", { name: he.admin.members.actions.suspend }).click();
  await page.getByRole("button", { name: he.common.confirm }).click();
  await expect(page.getByText(he.admin.members.done.suspend)).toBeVisible();

  await phone.getByRole("link", { name: he.nav.search }).click();
  await expect(phone).toHaveURL(/\/inactive$/);
  await expect(phone.getByRole("heading", { name: he.inactive.title })).toBeVisible();
  await expect(phone.getByText(he.common.genericError)).toHaveCount(0);
  await other.close();
});

test.describe("nothing free", () => {
  test.use({ freeMinutes: 0 });

  test("a request reaches an owner, who offers the spot from home", async ({ browser, page, seed }) => {
    // Noa hears requests all day, so the test doesn't depend on the hour it runs.
    const noaToken = await tokenFor(page, seed, "noa");
    const hours = await page.request.patch("/api/profile/notifications", {
      headers: { authorization: `Bearer ${noaToken}` },
      data: { request_hours_start: "00:00", request_hours_end: "23:59" },
    });
    expect(hours.ok(), await hours.text()).toBe(true);

    // Avi has no spot.
    await loginAs(page, seed, "avi", "/requests/new");
    await expect(page.getByRole("heading", { name: he.requests.newTitle })).toBeVisible();
    await expectPhoneLayout(page);
    await expectAccessible(page);
    await page.getByRole("button", { name: he.requests.send }).click();
    const progress = page.getByRole("region", { name: he.requests.progressLabel });
    await expect(progress.getByText(he.requests.waiting)).toBeVisible();
    await expectAccessible(page);

    const other = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId: "Asia/Jerusalem" });
    const noa = await other.newPage();
    await loginAs(noa, seed, "noa", "/");
    await noa.getByRole("button", { name: he.requests.offer }).click();
    await expectAccessible(noa);
    await noa.getByRole("button", { name: he.requests.offerConfirm }).click();
    await expect(noa.getByText(he.requests.offered("12", "אבי"))).toBeVisible();
    await other.close();

    await page.reload();
    await expect(page.getByRole("region", { name: he.requests.found }).getByText(he.spot("12"))).toBeVisible();
    await expectAccessible(page);
  });
});

test("the profile sheet and the new password screen are accessible", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/");
  await page.getByRole("button", { name: he.header.profile }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: he.profile.settingsLink })).toBeVisible();
  await expectAccessible(page);

  await page.goto("/reset-password");
  await expect(page.getByRole("heading", { name: he.reset.title })).toBeVisible();
  await expectAccessible(page);
});
