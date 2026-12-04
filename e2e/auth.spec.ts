// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { he } from "../src/strings/he";

import { expect, expectAccessible, expectPhoneLayout, lastEmail, open, test } from "./fixtures";

test("welcome: right to left, fits the phone, accessible", async ({ page, seed }) => {
  void seed;
  await page.goto("/welcome");
  await expect(page.getByText(he.welcome.tagline)).toBeVisible();
  await expectPhoneLayout(page);
  await expectAccessible(page);
});

test("login with a password lands on home", async ({ page, seed }) => {
  await open(page, "/login");
  await expectAccessible(page);
  await page.getByLabel(he.fields.email).fill(seed.people.dana);
  await page.getByLabel(he.fields.password).fill(seed.password);
  await page.getByRole("button", { name: he.login.submit }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(he.header.hello("דנה"))).toBeVisible();
  await expectPhoneLayout(page);
});

test("a wrong password says so", async ({ page, seed }) => {
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(seed.people.dana);
  await page.getByLabel(he.fields.password).fill("not-the-password");
  await page.getByRole("button", { name: he.login.submit }).click();
  await expect(page.getByText(he.login.invalidCredentials)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("signup, confirm the email, join with the building code, then wait for approval", async ({ page, seed }) => {
  const email = "shir@example.org";
  await open(page, "/signup");
  await expectAccessible(page);
  await page.getByLabel(he.fields.email).fill(email);
  await page.getByLabel(he.signup.passwordOptional).fill("shir-password-1");
  await page.getByRole("button", { name: he.signup.createAccount }).click();
  await expect(page.getByText(he.signup.checkEmailTitle)).toBeVisible();

  // The link in the email (sent by the API through the Send Email hook).
  const link = await lastEmail(page, email);
  await page.goto(`/auth/confirm?token_hash=${link.token_hash}&type=${link.type}`);

  await expect(page.getByText(he.signup.buildingTitle)).toBeVisible();
  await page.getByLabel(he.fields.joinCode).fill(seed.join_code.toLowerCase());
  await page.getByRole("button", { name: he.signup.checkCode }).click();
  await expect(page.getByText(he.signup.building(seed.building))).toBeVisible();
  await page.getByRole("button", { name: "15" }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: he.common.next }).click();

  await expect(page.getByText(he.signup.detailsTitle)).toBeVisible();
  await page.getByLabel(he.fields.fullName).fill("שיר אברהם");
  await page.getByLabel(he.fields.phone).fill("050-1234567");
  await expectAccessible(page);
  await page.getByRole("button", { name: he.signup.finish }).click();

  await expect(page.getByText(he.pending.title)).toBeVisible();
  await expect(page.getByText(he.pending.building(seed.building))).toBeVisible();
  await expectAccessible(page);
});
