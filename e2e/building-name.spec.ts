// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { he } from "../src/strings/he";

import { E2E_API } from "./env";
import { expect, expectAccessible, expectHeadings, expectPhoneLayout, loginAs, test } from "./fixtures";

// The building's name (2026-12-11): a new building's admin names it first, then renames it in the settings.
test("the admin names a new building first, then renames it in the settings", async ({ page, seed }) => {
  const forgot = await page.request.post(`${E2E_API}/__e2e/forget-name`);
  expect(forgot.ok()).toBe(true);
  await loginAs(page, seed, "avi", "/admin");

  // The first step: the working name is there to keep or change, and the tabs wait.
  await expect(page.getByRole("heading", { name: he.admin.name.title })).toBeVisible();
  const field = page.getByLabel(he.admin.name.label);
  await expect(field).toHaveValue("בניין הבדיקות");
  await expect(page.getByRole("navigation", { name: he.admin.nav.label })).toBeHidden();
  await expectPhoneLayout(page);
  await expectAccessible(page);
  await expectHeadings(page);

  // A name the server would refuse says so, and nothing is saved.
  await field.fill("א");
  await page.getByRole("button", { name: he.admin.name.start }).click();
  await expect(page.getByText(he.admin.name.invalid)).toBeVisible();

  await field.fill("  הרצל   12 ");
  await page.getByRole("button", { name: he.admin.name.start }).click();
  const nav = page.getByRole("navigation", { name: he.admin.nav.label });
  await expect(nav).toBeVisible();
  await expect(page.getByRole("banner").getByText("הרצל 12")).toBeVisible();

  // Named: the next visit goes straight in.
  await page.reload();
  await expect(nav).toBeVisible();
  await expect(page.getByRole("heading", { name: he.admin.name.title })).toBeHidden();

  // The rename, in the settings.
  await nav.getByRole("link", { name: he.admin.nav.settings }).click();
  const rename = page.getByLabel(he.admin.name.label);
  await expect(rename).toHaveValue("הרצל 12");
  const save = page.getByRole("button", { name: he.admin.name.save });
  await expect(save).toBeDisabled();
  await rename.fill("הדקל 5");
  await save.click();
  await expect(page.getByText(he.admin.name.saved)).toBeVisible();
  await expect(page.getByRole("banner").getByText("הדקל 5")).toBeVisible();
  await expectAccessible(page);

  await page.goto("/admin/settings/log");
  await expect(page.getByText(he.admin.log.actions["building.name"]!).first()).toBeVisible();
  await expect(page.getByText(he.admin.log.buildingName("הדקל 5"))).toBeVisible();
});
