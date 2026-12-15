// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { type Page } from "@playwright/test";

import { he } from "../src/strings/he";

import { E2E_WEB } from "./env";
import {
  dropSession,
  expect,
  expectAccessible,
  expectHeadings,
  expectPhoneLayout,
  lastMail,
  loginAs,
  open,
  type Seed,
  test,
  tokenFor,
} from "./fixtures";

// Changing the account's email (open issue 30).
const NEW = "dana.new@example.org";

async function loginWith(page: Page, seed: Seed, email: string): Promise<void> {
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(email);
  await page.getByLabel(he.fields.password).fill(seed.password);
  await page.getByRole("button", { name: he.login.submit }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(he.header.hello("דנה"))).toBeVisible();
}

test("a resident changes the email with a code from each address, then logs in with the new one", async ({
  page,
  seed,
}) => {
  await loginAs(page, seed, "dana", "/settings");
  await expect(page.getByText(seed.people.dana)).toBeVisible();
  await page.getByRole("button", { name: he.emailChange.button }).click();
  const sheet = page.getByRole("dialog");
  // What the change does is said before it happens.
  for (const line of he.emailChange.effects) await expect(sheet.getByText(line)).toBeVisible();
  await expectAccessible(page);

  await sheet.getByLabel(he.emailChange.newEmail).fill(NEW);
  const sent = page.waitForResponse("**/api/me/email/codes");
  await sheet.getByRole("button", { name: he.emailChange.sendCodes }).click();
  await sent;
  const oldCode = (await lastMail(page, seed.people.dana)).code;
  const newCode = (await lastMail(page, NEW)).code;
  // axe reads the toast's colours mid fade-in: wait until it has settled.
  const toast = page.getByText(he.emailChange.codesSent).last();
  await expect(toast).toBeVisible();
  await toast.evaluate((el) =>
    Promise.all((el.closest(".animate-in") ?? el).getAnimations().map((a) => a.finished)),
  );
  await expectAccessible(page);

  // Swapped codes change nothing.
  await sheet.getByLabel(he.emailChange.oldCode).fill(newCode);
  await sheet.getByLabel(he.emailChange.newCode).fill(oldCode);
  await sheet.getByRole("button", { name: he.emailChange.submit }).click();
  await expect(sheet.getByText(he.emailChange.wrongCodes)).toBeVisible();

  await sheet.getByLabel(he.emailChange.oldCode).fill(oldCode);
  await sheet.getByLabel(he.emailChange.newCode).fill(newCode);
  await sheet.getByRole("button", { name: he.emailChange.submit }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText(he.emailChange.done)).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("valet.session"))).toBeNull();

  // The old address no longer logs in; the new one does.
  const old = await page.request.post("/api/auth/login", {
    data: { email: seed.people.dana, password: seed.password },
  });
  expect(old.ok()).toBe(false);
  await loginWith(page, seed, NEW);

  // And it can't change again for 7 days.
  await page.goto("/settings");
  await expect(page.getByText(NEW)).toBeVisible();
  await expect(page.getByRole("button", { name: he.emailChange.button })).toBeDisabled();
  await expectAccessible(page);
  await expectPhoneLayout(page);
});

test("with no access to the old address, the committee's one-time link changes it", async ({ browser, page, seed }) => {
  await loginAs(page, seed, "avi", "/admin/members");
  // Another admin's link comes only from the system admin: no button on Avi's own card.
  const dana = page.getByRole("listitem").filter({ hasText: "דנה" });
  await dana.getByRole("button", { name: he.admin.members.emailLink.button }).click();
  await expect(page.getByText(he.admin.members.emailLink.question("דנה כהן"))).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: he.admin.members.emailLink.create }).click();
  await expect(page.getByRole("heading", { name: he.admin.members.emailLink.title })).toBeVisible();
  const url = await page.getByRole("dialog").locator("p[dir=ltr]").textContent();
  expect(url).toMatch(/\/email-change#[A-Za-z0-9_-]{43}$/);
  await expectAccessible(page);
  await page.getByRole("button", { name: he.admin.members.emailLink.finished }).click();

  // Opened on the resident's phone, with no session.
  const phone = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId: "Asia/Jerusalem" });
  const resident = await phone.newPage();
  await resident.goto(url!);
  await expect(resident.getByLabel(he.emailChange.newEmail)).toBeVisible();
  // The token leaves the address bar, and the page never shows the current address.
  await expect(resident).toHaveURL(/\/email-change$/);
  await expect(resident.getByText(seed.people.dana)).toHaveCount(0);
  await expectAccessible(resident);
  await expectHeadings(resident);
  await expectPhoneLayout(resident);

  await resident.getByLabel(he.emailChange.newEmail).fill(NEW);
  const sent = resident.waitForResponse("**/api/email-change/code");
  await resident.getByRole("button", { name: he.emailChange.sendCode }).click();
  await sent;
  await expect(resident.getByText(NEW)).toBeVisible();
  await resident.getByLabel(he.emailChange.code).fill((await lastMail(resident, NEW)).code);
  await expectAccessible(resident);
  await resident.getByRole("button", { name: he.emailChange.submit }).click();
  await expect(resident.getByRole("heading", { name: he.emailChange.doneTitle })).toBeVisible();
  await expectAccessible(resident);

  // Used once. (From another page: the same page would only change its fragment.)
  await resident.goto("/about");
  await resident.goto(url!);
  await expect(resident.getByText(he.emailChange.linkInvalid)).toBeVisible();
  await loginWith(resident, seed, NEW);
  await phone.close();

  // The committee's log has the link.
  await page.goto("/admin/settings/log");
  await expect(page.getByText(he.admin.log.actions["profile.email_link"]!).first()).toBeVisible();
  await dropSession(page);
});

test('"not me" from the old address blocks the account until the committee\'s link opens it', async ({
  browser,
  page,
  seed,
}) => {
  // Dana's address changes, by a code from each address.
  const auth = { authorization: `Bearer ${await tokenFor(page, seed, "dana")}` };
  expect((await page.request.post("/api/me/email/codes", { headers: auth, data: { email: NEW } })).ok()).toBe(true);
  const old_code = (await lastMail(page, seed.people.dana)).code;
  const new_code = (await lastMail(page, NEW)).code;
  const changed = await page.request.post("/api/me/email", { headers: auth, data: { email: NEW, old_code, new_code } });
  expect(changed.ok()).toBe(true);

  // The old address's notice has the link; the new one's doesn't.
  const link = (await lastMail(page, seed.people.dana)).text.match(/https?:\/\/\S+\/not-me#[A-Za-z0-9_-]{43}/)?.[0];
  expect(link).toBeTruthy();
  expect((await lastMail(page, NEW)).text).not.toContain("/not-me#");
  const url = new URL(link!);

  // Opening the link does nothing; the button blocks.
  const phone = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId: "Asia/Jerusalem" });
  const owner = await phone.newPage();
  await owner.goto(url.pathname + url.hash);
  await expect(owner.getByRole("heading", { name: he.notMe.title })).toBeVisible();
  await expect(owner).toHaveURL(/\/not-me$/);
  for (const line of he.notMe.effects) await expect(owner.getByText(line)).toBeVisible();
  await expectAccessible(owner);
  await expectHeadings(owner);
  await expectPhoneLayout(owner);
  await owner.getByRole("button", { name: he.notMe.button }).click();
  await expect(owner.getByRole("heading", { name: he.notMe.doneTitle })).toBeVisible();
  await expectAccessible(owner);

  // Used once: the page asks the server only on the button.
  await owner.goto("/about");
  await owner.goto(url.pathname + url.hash);
  await owner.getByRole("button", { name: he.notMe.button }).click();
  await expect(owner.getByText(he.notMe.invalid)).toBeVisible();
  await phone.close();

  // The new address no longer logs in, and says why.
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(NEW);
  await page.getByLabel(he.fields.password).fill(seed.password);
  await page.getByRole("button", { name: he.login.submit }).click();
  await expect(page.getByText(he.errors.ACCOUNT_BLOCKED)).toBeVisible();

  // The committee sees it, and its one-time link opens the account with the same address.
  await loginAs(page, seed, "avi", "/admin/members");
  const dana = page.getByRole("listitem").filter({ hasText: "דנה" });
  await expect(dana.getByText(he.admin.members.blocked)).toBeVisible();
  await expectAccessible(page);
  await dana.getByRole("button", { name: he.admin.members.emailLink.button }).click();
  await page.getByRole("dialog").getByRole("button", { name: he.admin.members.emailLink.create }).click();
  const opening = await page.getByRole("dialog").locator("p[dir=ltr]").textContent();
  await page.getByRole("button", { name: he.admin.members.emailLink.finished }).click();
  await dropSession(page);

  await page.goto(opening!);
  await page.getByLabel(he.emailChange.newEmail).fill(NEW);
  const sent = page.waitForResponse("**/api/email-change/code");
  await page.getByRole("button", { name: he.emailChange.sendCode }).click();
  await sent;
  await page.getByLabel(he.emailChange.code).fill((await lastMail(page, NEW)).code);
  await page.getByRole("button", { name: he.emailChange.submit }).click();
  await expect(page.getByRole("heading", { name: he.emailChange.doneTitle })).toBeVisible();
  await loginWith(page, seed, NEW);
});
