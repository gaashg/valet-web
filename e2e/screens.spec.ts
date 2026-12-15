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
import {
  expect,
  expectAccessible,
  expectHeadings,
  expectPhoneLayout,
  loginAs,
  open,
  type Seed,
  test,
  tokenFor,
} from "./fixtures";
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

// CR-29: a confirm sheet's button calls the server, so it's off while offline.
test("offline: the admin's confirm button is off until the connection is back", async ({ context, page, seed }) => {
  await loginAsAdmin(page, seed);
  await open(page, "/admin/settings");
  await page.getByRole("button", { name: he.admin.settings.rotate }).click();
  const confirm = page.getByRole("dialog").getByRole("button", { name: he.admin.settings.rotate });
  await expect(confirm).toBeEnabled();
  await context.setOffline(true);
  await expect(confirm).toBeDisabled();
  await context.setOffline(false);
  await expect(confirm).toBeEnabled();
});

// CR-24: the greeting isn't a heading; each screen has one h1 and its own tab title.
test("every resident screen has one h1 and its own title", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/");
  const screens = [
    ["/", he.nav.home, null],
    ["/search", he.search.title, he.search.title],
    ["/my-spot", he.nav.mySpot, he.nav.mySpot],
    ["/history", he.history.title, he.history.title],
    ["/notifications", he.notifications.title, he.notifications.title],
    ["/settings", he.settings.title, he.settings.title],
    ["/requests", he.requests.title, he.requests.title],
    ["/requests/new", he.requests.newHeading(seed.building), he.requests.newTitle],
  ] as const;
  for (const [path, heading, title] of screens) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await page.waitForLoadState("networkidle");
    await expectHeadings(page);
    await expect(page).toHaveTitle(title ? `${title} · ${he.appName}` : he.appName);
  }
});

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

// Open issue 22: the admin finds one spot's bookings on one day, and cancels one.
test("the admin finds a spot's booking by day and cancels it with a reason", async ({ page, seed }) => {
  // Dana books Noa's spot 12 for an hour, starting in an hour.
  const token = await tokenFor(page, seed, "dana");
  const slot = 10 * 60_000;
  const start = new Date(Math.ceil(Date.now() / slot) * slot + 3_600_000);
  const end = new Date(start.getTime() + 3_600_000);
  const booked = await page.request.post("/api/bookings", {
    headers: { authorization: `Bearer ${token}` },
    data: { spot_ids: [seed.spots["12"]], start: start.toISOString(), end: end.toISOString() },
  });
  expect(booked.ok(), await booked.text()).toBe(true);
  const israel = (moment: Date) => moment.toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
  const tomorrow = israel(start) !== israel(new Date());

  await loginAsAdmin(page, seed);
  await open(page, "/admin/spots");
  await page.getByRole("button", { name: he.admin.spots.bookingsOf("12") }).click();
  // The dialog's name follows the view's title, so find it by role alone.
  const sheet = page.getByRole("dialog");
  await expect(sheet).toHaveAccessibleName(he.admin.spots.bookingsTitle("12"));
  if (tomorrow) await sheet.getByRole("radio", { name: he.time.tomorrow }).click();
  const list = sheet.getByRole("list", { name: he.admin.spots.bookingsTitle("12") });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expectAccessible(page);

  await list.getByRole("button", { name: he.admin.spots.cancel }).click();
  const title = sheet.getByRole("heading", { name: /\?$/ });
  await expect(title).toBeFocused();
  await sheet.getByRole("radio", { name: he.admin.spots.reasons.maintenance }).click();
  await expectAccessible(page);
  await sheet.getByRole("button", { name: he.mySpot.reasonConfirm }).click();
  await expect(page.getByRole("status").filter({ hasText: he.admin.spots.cancelled })).toBeVisible();
  await expect(sheet.getByText(he.admin.spots.bookingsEmpty)).toBeVisible();
  await expect(sheet.getByRole("heading", { name: he.admin.spots.bookingsTitle("12") })).toBeFocused();

  await page.goto("/admin/settings/log");
  await expect(page.getByText(he.admin.log.actions["booking.list"]!).first()).toBeVisible();
  await expect(page.getByText(he.admin.log.actions["booking.cancel"]!)).toBeVisible();
});

// CR-25: the count under a message changes on every key, so a screen reader is
// told only near the limit and at it.
test("the message's length is spoken only near the limit", async ({ page, seed }) => {
  const t = he.admin.messages;
  await loginAsAdmin(page, seed);
  await page.goto("/admin/messages");
  const box = page.getByLabel(t.text, { exact: true });
  const spoken = page.locator("[aria-live]").filter({ hasText: /\S/ });
  await box.fill("א".repeat(479));
  await expect(page.getByText(t.left(21))).toBeVisible();
  expect(await page.getByText(t.left(21)).getAttribute("aria-live")).toBeNull();
  await expect(spoken).toHaveCount(0);
  await box.fill("א".repeat(480));
  await expect(spoken).toHaveText(t.nearlyFull(20));
  await box.fill("א".repeat(500));
  await expect(spoken).toHaveText(t.full);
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

// The owner, 2026-12-14: an invite gives at most the building's "spots in one invite".
test("an invite gives no more spots than the building's setting", async ({ page, seed }) => {
  await loginAsAdmin(page, seed);
  await page.goto("/admin/settings");
  await page.getByLabel(he.admin.settings.fields.max_spots_per_invite).fill("2");
  await page.getByRole("button", { name: he.common.save }).click();
  await expect(page.getByText(he.admin.settings.saved)).toBeVisible();

  await page.goto("/admin/members");
  await page.getByRole("button", { name: he.admin.members.invite }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText(he.admin.invite.spotsLimit(2))).toBeVisible();
  const chip = (number: string) => sheet.getByRole("button", { name: number, exact: true });
  await chip("7").click();
  await chip("12").click();
  await chip("15").click();
  await expect(chip("15")).toHaveAttribute("aria-pressed", "false");
  await expect(sheet.getByRole("status")).toHaveText(he.admin.invite.spotsTooMany(2));
  await expectAccessible(page);

  await chip("12").click();
  await expect(sheet.getByText(he.admin.invite.spotsTooMany(2))).toHaveCount(0);
  await chip("15").click();
  await expect(chip("15")).toHaveAttribute("aria-pressed", "true");
  const created = page.waitForResponse("**/api/admin/invites");
  await sheet.getByRole("button", { name: he.admin.invite.create }).click();
  expect((await created).status()).toBe(201);
  await expect(sheet.getByText(/\/invite#/)).toBeVisible();
});

// The owner, 2026-12-14: only the switch itself changes a setting, not a tap on its text.
test("a setting's switch changes only when the switch is pressed", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/settings");
  const guestVacated = page.getByRole("switch", { name: he.settings.guestVacated });
  await expect(guestVacated).toHaveAccessibleDescription(he.settings.guestVacatedHelp);
  const before = await guestVacated.getAttribute("aria-checked");
  await page.getByText(he.settings.guestVacated, { exact: true }).click();
  await page.getByText(he.settings.guestVacatedHelp, { exact: true }).click();
  await expect(guestVacated).toHaveAttribute("aria-checked", before!);
  const saved = page.waitForResponse(
    (response) => response.url().includes("/api/profile/notifications") && response.request().method() === "PATCH",
  );
  await guestVacated.click();
  expect((await saved).ok()).toBe(true);
  await expect(guestVacated).toHaveAttribute("aria-checked", before === "true" ? "false" : "true");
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

  await phone.getByRole("link", { name: he.nav.search, exact: true }).click();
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
    await expect(page.getByRole("heading", { name: he.requests.newHeading(seed.building) })).toBeVisible();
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

  test("the requester finds their request on home, opens it, and a cancelled one shows only as cancelled", async ({
    page,
    seed,
  }) => {
    // Avi has no spot.
    await loginAs(page, seed, "avi", "/requests/new");
    await page.getByRole("button", { name: he.requests.send }).click();
    await expect(page.getByText(he.requests.waiting)).toBeVisible();

    // Home's request card shows it as theirs, with no "my spot is free" (decision 32).
    await page.getByRole("link", { name: he.nav.home }).click();
    const card = page.getByRole("region", { name: he.requests.cardLabel(he.requests.myRequest, "אחת", 1) });
    await expect(card.getByRole("link", { name: "חנייה אחת" })).toBeVisible();
    await expect(card.getByText(he.requests.noneYet)).toBeVisible();
    await expect(card.getByRole("button", { name: he.requests.offer })).toHaveCount(0);
    await expectAccessible(page);
    await expectPhoneLayout(page);
    await card.getByRole("link", { name: he.requests.openMine }).click();

    await expect(page.getByText(he.requests.waiting)).toBeVisible();
    await expect(page.getByText(he.requests.myRequest)).toBeVisible();
    await expect(page.getByText(he.requests.fromBuilding)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).not.toContainText("אבי");

    await page.getByRole("button", { name: he.requests.cancel }).click();
    await page.getByRole("dialog").getByRole("button", { name: he.requests.cancelConfirm }).click();
    // The page's own line (the toast says it too).
    await expect(page.getByRole("main").getByText(he.requests.closed.cancelled)).toBeVisible();
    // No "not found yet" next to "cancelled".
    await expect(page.getByRole("region", { name: he.requests.progressLabel })).toHaveCount(0);
    await expect(page.getByText(he.requests.noneYet)).toHaveCount(0);
    await expectAccessible(page);

    // Home no longer shows it.
    await page.getByRole("link", { name: he.nav.home }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(he.requests.myRequest)).toHaveCount(0);
  });

  // Open issue 8: a red card on home while a report is open.
  test("an open 'my spot is taken' report shows on home, until it's answered or solved", async ({
    browser,
    page,
    seed,
  }) => {
    // Spot 7 has no booking, so the report goes to the whole building.
    await loginAs(page, seed, "dana", "/");
    await page.getByRole("button", { name: he.home.occupied }).click();
    await page.getByRole("dialog").getByRole("button", { name: he.occupied.confirmButton }).click();
    await expect(page).toHaveURL(/\/occupied\/[0-9a-f-]+$/);
    const report = new URL(page.url()).pathname;

    await open(page, "/");
    const mine = page.getByRole("link", { name: he.occupied.homeMine("7") });
    await expect(mine).toContainText(he.occupied.homeOpen);
    await expectAccessible(page);
    await expectPhoneLayout(page);

    const other = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId: "Asia/Jerusalem" });
    const noa = await other.newPage();
    await loginAs(noa, seed, "noa", "/");
    await noa.getByRole("link", { name: he.occupied.homeAll("7") }).click();
    await expect(noa).toHaveURL(new RegExp(`${report}$`));
    await noa.getByRole("button", { name: he.occupied.notMe }).click();
    await expect(noa.getByText(he.occupied.answeredNotMe)).toBeVisible();
    await open(noa, "/");
    // The bar shows once home has loaded, so the card had its chance.
    await expect(noa.getByRole("region", { name: he.home.freeNow })).toBeVisible();
    await expect(noa.getByRole("link", { name: he.occupied.homeAll("7") })).toHaveCount(0);
    await other.close();

    await mine.click();
    await expect(page).toHaveURL(new RegExp(`${report}$`));
    await page.getByRole("button", { name: he.occupied.resolve }).click();
    await expect(page.getByText(he.occupied.closedResolved)).toBeVisible();
    await open(page, "/");
    await expect(page.getByRole("region", { name: he.home.freeNow })).toBeVisible();
    await expect(mine).toHaveCount(0);
  });
});

// Design 12.1 screens 3 and 14, DR-12 (web CR-33 row 7): the name and phone shown to the
// other side of a booking are edited in the settings, and on the pending screen.
test("a resident edits the phone and downloads their data; a pending one edits too", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/settings");
  const details = page.getByRole("region", { name: he.details.title });
  await expect(details.getByText("+972541234567")).toBeVisible();
  await details.getByRole("button", { name: he.details.edit }).click();
  const sheet = page.getByRole("dialog", { name: he.details.edit });
  await expect(sheet.getByLabel(he.fields.fullName)).toHaveValue(/\S/);
  await expectAccessible(page);
  await sheet.getByLabel(he.fields.phone).fill("12");
  await sheet.getByRole("button", { name: he.common.save }).click();
  await expect(sheet.getByText(he.signup.invalidPhone)).toBeVisible();
  await sheet.getByLabel(he.fields.phone).fill("052-7654321");
  await sheet.getByRole("button", { name: he.common.save }).click();
  await expect(page.getByRole("status").getByText(he.details.saved)).toBeVisible();
  await expect(sheet).toBeHidden();
  // The API keeps the digits only.
  await expect(details.getByText("0527654321")).toBeVisible();

  // The data file: the new phone in it, and its name says the day.
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: he.details.download }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(/^my-data-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await file.path();
  const { readFile } = await import("node:fs/promises");
  expect(await readFile(path, "utf8")).toContain("0527654321");

  await loginAs(page, seed, "ron", "/pending");
  await expect(page.getByRole("region", { name: he.details.title })).toBeVisible();
  await page.getByRole("button", { name: he.details.edit }).click();
  await expect(page.getByRole("dialog", { name: he.details.edit })).toBeVisible();
  await expectAccessible(page);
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

test.describe("the plan editor", () => {
  // WebKit can't route a page's requests while a service worker is running.
  test.use({ serviceWorkers: "block" });

  type Polygon = [number, number][];
  const image = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#ddd"/></svg>')}`;

  /** Two floors with no marks. A save is stored, so the next load returns it. */
  async function mockPlans(page: Page): Promise<{ id: string; saves: { spot_id: string; polygon: Polygon | null }[][] }[]> {
    const maps = ["-1", "-2"].map((floor, i) => ({
      id: `00000000-0000-4000-8000-00000000000${i + 1}`,
      floor,
      width: 400,
      height: 300,
      image_url: image,
      spots: [] as { spot_id: string; number: string; polygon: Polygon }[],
      saves: [] as { spot_id: string; polygon: Polygon | null }[][],
    }));
    await page.route(/\/api\/admin\/maps$/, (route) =>
      route.fulfill({ json: maps.map(({ id, floor, width, height, image_url, spots }) => ({ id, floor, width, height, image_url, spots })) }),
    );
    await page.route(/\/api\/admin\/maps\/[^/]+\/positions$/, async (route) => {
      const map = maps.find((m) => route.request().url().includes(m.id))!;
      const { positions } = route.request().postDataJSON() as { positions: { spot_id: string; polygon: Polygon | null }[] };
      map.saves.push(positions);
      for (const { spot_id, polygon } of positions) {
        map.spots = map.spots.filter((s) => s.spot_id !== spot_id);
        if (polygon) map.spots.push({ spot_id, number: "?", polygon });
      }
      await route.fulfill({ status: 204 });
    });
    return maps;
  }

  /** A point on the plan, in fractions of its width and height. */
  async function on(page: Page, x: number, y: number): Promise<[number, number]> {
    // A tap on a spot can scroll the page, and the mouse taps where the plan is now.
    await page.getByRole("application").scrollIntoViewIfNeeded();
    const box = (await page.getByRole("application").boundingBox())!;
    return [box.x + box.width * x, box.y + box.height * y];
  }

  async function drag(page: Page, from: [number, number], to: [number, number]): Promise<void> {
    await page.mouse.move(...(await on(page, ...from)));
    await page.mouse.down();
    await page.mouse.move(...(await on(page, ...to)), { steps: 4 });
    await page.mouse.up();
  }

  /** Marks the selected spot with two taps, on opposite corners. */
  async function mark(page: Page, from: [number, number], to: [number, number]): Promise<void> {
    await page.mouse.click(...(await on(page, ...from)));
    await page.mouse.click(...(await on(page, ...to)));
  }

  test("unsaved marks stay when the floor changes, and leaving asks first (CR-15)", async ({ page, seed }) => {
    await mockPlans(page);
    await loginAsAdmin(page, seed);
    await page.goto("/admin/maps");
    const chips = page.getByRole("group", { name: he.admin.maps.pickSpot }).getByRole("button");
    const unsaved = page.getByText(he.admin.maps.unsaved);
    await expect(chips.nth(1)).toBeVisible();
    const total = await chips.count();
    expect(total).toBeGreaterThanOrEqual(2);

    await chips.first().click();
    await mark(page, [0.1, 0.1], [0.3, 0.4]);
    // The next spot is picked by itself.
    await expect(chips.nth(1)).toHaveAttribute("aria-pressed", "true");
    await drag(page, [0.5, 0.1], [0.7, 0.4]);
    await expect(page.getByText(he.admin.maps.marked(2, total))).toBeVisible();
    await expect(unsaved).toBeVisible();

    const floors = page.getByRole("radiogroup", { name: he.admin.maps.floor });
    await floors.getByRole("radio", { name: he.admin.spots.floor("-2") }).click();
    await expect(unsaved).toHaveCount(0);
    await floors.getByRole("radio", { name: he.admin.spots.floor("-1") }).click();
    await expect(page.getByText(he.admin.maps.marked(2, total))).toBeVisible();
    await expect(unsaved).toBeVisible();

    const nav = page.getByRole("navigation", { name: he.admin.nav.label });
    const question = page.getByRole("dialog").filter({ hasText: he.admin.maps.leaveQuestion });
    await nav.getByRole("link", { name: he.admin.nav.spots }).click();
    await expect(question).toBeVisible();
    await question.getByRole("button", { name: he.common.cancel }).click();
    await expect(question).toHaveCount(0);
    await expect(page).toHaveURL(/\/admin\/maps$/);
    await expect(unsaved).toBeVisible();

    await nav.getByRole("link", { name: he.admin.nav.spots }).click();
    await question.getByRole("button", { name: he.admin.leave }).click();
    await expect(page).toHaveURL(/\/admin\/spots$/);
  });

  test("a plan link that fails is renewed each time, at most once a minute (CR-15)", async ({ page, seed }) => {
    const maps = (await mockPlans(page)).map(({ id }, i) => ({ id, floor: `-${i + 1}`, width: 400, height: 300, spots: [] }));
    // Every answer signs new links, as storage does. Floor -1's first three links fail.
    let answers = 0;
    await page.route(/\/api\/admin\/maps$/, (route) => {
      answers += 1;
      const link = answers <= 3 ? `/e2e-plan-${answers}.png` : image;
      return route.fulfill({ json: maps.map((map) => ({ ...map, image_url: map.floor === "-1" ? link : image })) });
    });
    await page.route(/\/e2e-plan-\d\.png$/, (route) => route.fulfill({ status: 404 }));
    await page.clock.install();
    await loginAsAdmin(page, seed);
    await page.goto("/admin/maps");
    const plan = page.locator("main img");
    const floors = page.getByRole("radiogroup", { name: he.admin.maps.floor });
    async function switchFloorsAndBack(): Promise<void> {
      await floors.getByRole("radio", { name: he.admin.spots.floor("-2") }).click();
      await floors.getByRole("radio", { name: he.admin.spots.floor("-1") }).click();
    }

    // The page's link fails, and a new one comes. It fails too: within the minute, nothing more.
    await expect(plan).toHaveAttribute("src", "/e2e-plan-2.png");
    await page.waitForLoadState("networkidle");
    await switchFloorsAndBack();
    await page.waitForLoadState("networkidle");
    expect(answers).toBe(2);

    // A minute on, the next failure brings a new link, until one works.
    await page.clock.fastForward("01:01");
    await switchFloorsAndBack();
    await expect(plan).toHaveAttribute("src", "/e2e-plan-3.png");
    await page.clock.fastForward("01:01");
    await switchFloorsAndBack();
    await expect(plan).toHaveAttribute("src", image);
    await expect.poll(() => plan.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(400);
    expect(answers).toBe(4);
  });

  test("a spot is marked with two taps, or moved and resized with the keys (CR-14)", async ({ page, seed }) => {
    const maps = await mockPlans(page);
    await loginAsAdmin(page, seed);
    await page.goto("/admin/maps");
    const chips = page.getByRole("group", { name: he.admin.maps.pickSpot }).getByRole("button");
    const plan = page.getByRole("application");

    // An icon button names itself in a tooltip, for a mouse.
    const replace = page.getByRole("button", { name: he.admin.maps.replace });
    await expect(replace).toHaveAttribute("title", he.admin.maps.replace);

    // Pressing the plan before choosing a spot says what comes first (a mouse on a PC).
    await page.mouse.click(...(await on(page, 0.5, 0.5)));
    await expect(page.getByText(he.admin.maps.pickFirst)).toBeVisible();
    await expect(page.getByTestId("corner")).toHaveCount(0);

    // Two taps: the first shows a corner, the second marks the spot.
    await chips.first().click();
    await expect(page.getByText(he.admin.maps.pickFirst)).toHaveCount(0);
    await page.mouse.click(...(await on(page, 0.2, 0.2)));
    await expect(page.getByTestId("corner")).toBeVisible();
    await page.mouse.click(...(await on(page, 0.4, 0.5)));
    await expect(page.getByTestId("corner")).toHaveCount(0);
    await expect(chips.nth(1)).toHaveAttribute("aria-pressed", "true");

    // The keyboard: the first arrow puts a mark in the middle, then it moves and grows.
    const second = he.spot((await chips.nth(1).textContent())!.trim());
    await expect(plan).toHaveAccessibleName(he.admin.maps.overlay(second));
    await plan.focus();
    await page.keyboard.press("ArrowRight");
    const where = page.locator("[aria-live=polite]").filter({ hasText: second });
    await expect(where).toHaveText(he.admin.maps.markAt(second, 45, 45, 10, 10));
    await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Alt+ArrowDown");
    await expect(where).toHaveText(he.admin.maps.markAt(second, 50, 46, 10, 11));
    await expect(page).toHaveURL(/\/admin\/maps$/);
    await expectAccessible(page);

    await page.getByRole("button", { name: he.admin.maps.saveMarks }).click();
    await expect(page.getByText(he.admin.maps.unsaved)).toHaveCount(0);
    const [saved] = maps[0]!.saves;
    expect(saved).toHaveLength(2);
    const box = (polygon: Polygon) => [polygon[0]![0], polygon[0]![1], polygon[2]![0], polygon[2]![1]].map((v) => Math.round(v * 100));
    expect(saved!.map(({ polygon }) => box(polygon!))).toEqual([
      [20, 20, 40, 50],
      [50, 46, 60, 57],
    ]);
  });
});

test.describe("the channel switches in the settings", () => {
  // WebKit can't route a page's requests while a service worker is running.
  test.use({ serviceWorkers: "block" });

  test("with push and Telegram connected, each has a switch, and none chosen says so", async ({ page, seed }) => {
    // The real settings, as if this phone had push and Telegram were linked (open issue 7).
    await page.route("**/api/profile/notifications", async (route) => {
      const response = await route.fetch();
      const json = { ...(await response.json()), push_devices: 1, telegram_connected: true };
      await route.fulfill({ response, json });
    });
    await loginAs(page, seed, "dana", "/settings");
    const push = page.getByRole("switch", { name: he.settings.push.title });
    const telegram = page.getByRole("switch", { name: he.settings.telegram.title });
    await expect(push).toBeChecked();
    await expect(telegram).toBeChecked();

    await telegram.click();
    await expect(telegram).not.toBeChecked();
    await expect(push).toBeChecked();
    await push.click();
    await expect(push).not.toBeChecked();
    await expect(page.getByText(he.settings.noneChosen)).toBeVisible();
    await expectAccessible(page);

    await page.reload();
    await expect(page.getByRole("switch", { name: he.settings.push.title })).not.toBeChecked();
    await page.getByRole("switch", { name: he.settings.telegram.title }).click();
    await expect(page.getByRole("switch", { name: he.settings.telegram.title })).toBeChecked();
    await expect(page.getByText(he.settings.noneChosen)).toHaveCount(0);
  });
});
