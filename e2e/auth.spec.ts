// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { he } from "../src/strings/he";

import { E2E_API, E2E_WEB } from "./env";
import {
  dropSession,
  expect,
  expectAccessible,
  expectHeadings,
  expectPhoneLayout,
  lastEmail,
  lastMail,
  loginAs,
  open,
  test,
} from "./fixtures";

test("welcome: right to left, fits the phone, accessible", async ({ page, seed }) => {
  void seed;
  await page.goto("/welcome");
  await expect(page.getByText(he.welcome.tagline)).toBeVisible();
  await expectPhoneLayout(page);
  await expectAccessible(page);
});

test("login with a password lands on home", async ({ browserName, page, seed }) => {
  await open(page, "/login");
  await expectAccessible(page);
  await page.getByLabel(he.fields.email).fill(seed.people.dana);
  await page.getByLabel(he.fields.password).fill(seed.password);
  await page.getByRole("button", { name: he.login.submit }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(he.header.hello("דנה"))).toBeVisible();
  await expectPhoneLayout(page);

  // The tokens are in httpOnly cookies that script can't read; the page keeps no token (open issue 28).
  // The API sends SameSite=Strict (its tests check the header); Playwright's WebKit on Windows reports "None".
  const cookies = await page.context().cookies();
  for (const name of ["valet_access", "valet_refresh"]) {
    const sent = cookies.find((cookie) => cookie.name === name);
    expect(sent).toMatchObject({ httpOnly: true });
    if (browserName !== "webkit") expect(sent?.sameSite).toBe("Strict");
  }
  expect(await page.evaluate(() => document.cookie)).not.toContain("valet_");
  expect(await page.evaluate(() => window.localStorage.getItem("valet.session"))).not.toMatch(/token/);
});

// DR-16: a member who joined before the consent step agrees once, then goes on.
test("a member who never agreed to the privacy policy is asked first", async ({ page, seed }) => {
  const forgot = await page.request.post(`${E2E_API}/__e2e/forget-consent`, { params: { person: "dana" } });
  expect(forgot.ok()).toBe(true);
  await loginAs(page, seed, "dana", "/search");
  await expect(page).toHaveURL(/\/consent$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(he.consent.title);
  await expect(page.getByText(he.consent.first)).toBeVisible();
  await expect(page).toHaveTitle(`${he.consent.title} · ${he.appName}`);
  await expectHeadings(page);
  await expectPhoneLayout(page);
  await expectAccessible(page);

  // The button waits for both boxes.
  const agree = page.getByRole("button", { name: he.consent.agree });
  await expect(agree).toBeDisabled();
  await page.getByLabel(he.signup.adult).check();
  await expect(agree).toBeDisabled();
  await page.getByLabel(he.signup.consent).check();
  await agree.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(he.header.hello("דנה"))).toBeVisible();

  // Agreed: the next visit goes straight in.
  await page.goto("/consent");
  await expect(page).toHaveURL(/\/$/);
});

test("logging out forgets the person's links and any invite on this phone", async ({ page, seed }) => {
  // An invite opened here before logging in is no use to an active resident (CR-10).
  await page.goto("/about");
  await page.evaluate(() =>
    window.localStorage.setItem("valet.invite", JSON.stringify({ token: "x".repeat(22), savedAt: Date.now() })),
  );
  await loginAs(page, seed, "dana", "/");
  await expect(page.getByText(he.header.hello("דנה"))).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("valet.invite"))).toBeNull();

  const links = JSON.stringify({ p1: { token: "y".repeat(22), expires: "2099-01-01T00:00:00Z" } });
  await page.evaluate((value) => window.localStorage.setItem("valet.guestLinks", value), links);
  await page.getByRole("button", { name: he.header.profile }).click();
  await page.getByRole("dialog").getByRole("button", { name: he.common.logout }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  const left = await page.evaluate(() => [window.localStorage.getItem("valet.session"), window.localStorage.getItem("valet.guestLinks")]);
  expect(left).toEqual([null, null]);
  expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain("valet_access");
});

// CR-9: a lost phone is logged out at its next request, not when its token expires.
test("logging out of every device logs the other phone out too", async ({ browser, page, seed }) => {
  const other = await browser.newContext({ baseURL: E2E_WEB, locale: "he-IL", timezoneId: "Asia/Jerusalem" });
  const lost = await other.newPage();
  await loginAs(lost, seed, "dana", "/");
  await expect(lost.getByText(he.header.hello("דנה"))).toBeVisible();

  await loginAs(page, seed, "dana", "/settings");
  await page.getByRole("button", { name: he.logoutEverywhere.button }).click();
  await expect(page.getByText(he.logoutEverywhere.question)).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("dialog").getByRole("button", { name: he.logoutEverywhere.confirm }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  expect(await page.evaluate(() => window.localStorage.getItem("valet.session"))).toBeNull();

  await lost.reload();
  await expect(lost).toHaveURL(/\/welcome$/);
  expect(await lost.evaluate(() => window.localStorage.getItem("valet.session"))).toBeNull();
  await other.close();
});

test("a wrong password says so", async ({ page, seed }) => {
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(seed.people.dana);
  await page.getByLabel(he.fields.password).fill("not-the-password");
  await page.getByRole("button", { name: he.login.submit }).click();
  await expect(page.getByText(he.login.invalidCredentials)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

// CR-28: a link cut short by a mail app used to leave the skeleton up forever.
test("a broken invite link says so", async ({ page, seed }) => {
  void seed;
  await page.goto("/invite#abc%E0%A4");
  await expect(page.getByText(he.invite.missing)).toBeVisible();
  await expectAccessible(page);
});

// Open issue 13: with no invite, a person sends a request, and the account is made only
// when the admin approves it. The approval email's link chooses a password.
test("ask to join with no account, then the admin approves and the email link sets a password", async ({ page, seed }) => {
  const email = "shir@example.org";
  await open(page, "/signup");
  await expect(page).toHaveURL(/\/join-request$/);
  await expectAccessible(page);
  await page.getByLabel(he.fields.joinCode).fill(seed.join_code.toLowerCase());
  await page.getByRole("button", { name: he.signup.checkCode }).click();
  await expect(page.getByText(he.signup.building(seed.building))).toBeVisible();
  await page.getByRole("button", { name: "15" }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: he.common.next }).click();

  await expect(page.getByText(he.signup.detailsTitle)).toBeVisible();
  // Name, phone and email say they are required.
  await expect(page.getByText(he.fields.requiredMark)).toHaveCount(3);
  await page.getByLabel(he.fields.fullName).fill("שיר אברהם");
  await page.getByLabel(he.fields.phone, { exact: true }).fill("050-1234567");
  await page.getByLabel(he.fields.email).fill(email);
  await expectAccessible(page);
  // DR-16: both boxes are required, and the button waits for them.
  const sendCode = page.getByRole("button", { name: he.joinRequest.sendCode });
  await expect(sendCode).toBeDisabled();
  await page.getByLabel(he.signup.consent).check();
  await expect(sendCode).toBeDisabled();
  await page.getByLabel(he.signup.adult).check();
  // The code step shows at once; the email goes in the background (the API answers no sooner than its floor).
  const sent = page.waitForResponse("**/api/join-requests/code");
  await sendCode.click();

  await expect(page.getByRole("heading", { name: he.joinRequest.codeTitle })).toBeVisible();
  await expectAccessible(page);
  await sent;
  const { code } = await lastMail(page, email);
  await page.getByLabel(he.fields.emailCode).fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: he.joinRequest.submit }).click();
  await expect(page.getByText(he.emailCode.invalid)).toBeVisible();
  await page.getByLabel(he.fields.emailCode).fill(code);
  await page.getByRole("button", { name: he.joinRequest.submit }).click();
  await expect(page.getByText(he.joinRequest.sentTitle)).toBeVisible();
  await expect(page.getByText(he.joinRequest.sentBody(seed.building))).toBeVisible();
  await expectAccessible(page);
  await expectPhoneLayout(page);

  // The request waits as a pending member until the admin answers it.
  await loginAs(page, seed, "avi", "/admin/members");
  const shir = page.getByRole("listitem").filter({ hasText: "שיר" });
  await expect(shir.getByText(he.admin.members.status.pending)).toBeVisible();
  await shir.getByRole("button", { name: he.admin.members.actions.approve }).click();
  await expect(page.getByText(he.admin.members.done.approve)).toBeVisible();
  await dropSession(page);

  const approved = await lastMail(page, email);
  const link = approved.text.match(/\/auth\/confirm\?\S+/);
  expect(link).not.toBeNull();
  await page.goto(link![0]);
  await expect(page).toHaveURL(/\/reset-password$/);
});

// CR-1: the code in the email works where the link can't (the iPhone home-screen app).
test("login with the code from the email", async ({ page, seed }) => {
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(seed.people.dana);
  const sent = page.waitForResponse("**/api/auth/magic-link");
  await page.getByRole("button", { name: he.login.magicLink }).click();
  await expect(page.getByText(he.login.linkSent)).toBeVisible();
  await expectAccessible(page);
  await expectPhoneLayout(page);

  await sent;
  const { code } = await lastEmail(page, seed.people.dana);
  await page.getByLabel(he.fields.emailCode).fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: he.emailCode.submit }).click();
  await expect(page.getByText(he.emailCode.invalid)).toBeVisible();

  await page.getByLabel(he.fields.emailCode).fill(code);
  await page.getByRole("button", { name: he.emailCode.submit }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(he.header.hello("דנה"))).toBeVisible();
});

test("forgot password: the code from the email opens the new password screen", async ({ page, seed }) => {
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(seed.people.dana);
  const sent = page.waitForResponse("**/api/auth/recover");
  await page.getByRole("button", { name: he.login.forgot }).click();
  await expect(page.getByText(he.login.resetSent)).toBeVisible();
  await sent;
  const { code, type } = await lastEmail(page, seed.people.dana);
  expect(type).toBe("recovery");
  await page.getByLabel(he.fields.emailCode).fill(code);
  await page.getByRole("button", { name: he.emailCode.submit }).click();
  await expect(page).toHaveURL(/\/reset-password$/);
});

// Without an invite, the account step isn't offered: only a request (open issue 13).
test("an email that has an account is sent to login instead of asking to join", async ({ page, seed }) => {
  await open(page, "/join-request");
  await page.getByLabel(he.fields.joinCode).fill(seed.join_code);
  await page.getByRole("button", { name: he.signup.checkCode }).click();
  await page.getByRole("button", { name: he.signup.noSpot }).click();
  await page.getByRole("button", { name: he.common.next }).click();
  await page.getByLabel(he.fields.fullName).fill("דנה כהן");
  await page.getByLabel(he.fields.phone, { exact: true }).fill("050-1234567");
  await page.getByLabel(he.fields.email).fill(seed.people.dana);
  await page.getByLabel(he.signup.adult).check();
  await page.getByLabel(he.signup.consent).check();
  const sent = page.waitForResponse("**/api/join-requests/code");
  await page.getByRole("button", { name: he.joinRequest.sendCode }).click();
  await expect(page.getByRole("heading", { name: he.joinRequest.codeTitle })).toBeVisible();
  await sent;

  // The email holds a login link, not a code, so any code is refused.
  const mail = await lastMail(page, seed.people.dana);
  expect(mail.text).toContain("/login");
  await page.getByLabel(he.fields.emailCode).fill("123456");
  await page.getByRole("button", { name: he.joinRequest.submit }).click();
  await expect(page.getByText(he.emailCode.invalid)).toBeVisible();
});

// The code step doesn't wait for the email: a send held back still shows it, and a failed
// send says so there, with "send again".
test.describe("the join request's code", () => {
  // WebKit can't route a page's requests while a service worker is running.
  test.use({ serviceWorkers: "block" });

  test("asking to join moves to the code step at once, and a failed send shows there", async ({ page, seed }) => {
    let release: () => void = () => {};
    let reached: () => void = () => {};
    const held = new Promise<void>((resolve) => (reached = resolve));
    let calls = 0;
    await page.route("**/api/join-requests/code", async (route) => {
      calls += 1;
      if (calls === 1) {
        await new Promise<void>((resolve) => {
          release = resolve;
          reached();
        });
        await route.fulfill({ status: 429, json: { code: "RATE_LIMITED", message: "" } });
      } else await route.continue();
    });
    await open(page, "/join-request");
    await page.getByLabel(he.fields.joinCode).fill(seed.join_code);
    await page.getByRole("button", { name: he.signup.checkCode }).click();
    await page.getByRole("button", { name: he.signup.noSpot }).click();
    await page.getByRole("button", { name: he.common.next }).click();
    await page.getByLabel(he.fields.fullName).fill("שיר אברהם");
    await page.getByLabel(he.fields.phone, { exact: true }).fill("050-1234567");
    await page.getByLabel(he.fields.email).fill("shir@example.org");
    await page.getByLabel(he.signup.adult).check();
    await page.getByLabel(he.signup.consent).check();
    await page.getByRole("button", { name: he.joinRequest.sendCode }).click();

    await expect(page.getByRole("heading", { name: he.joinRequest.codeTitle })).toBeVisible();
    const again = page.getByRole("button", { name: he.signup.resend });
    await expect(again).toBeDisabled();
    await held;
    release();
    await expect(page.getByText(he.common.rateLimited)).toBeVisible();
    await again.click();
    await expect(page.getByText(he.signup.resent)).toBeVisible();
    await expect(page.getByText(he.common.rateLimited)).toHaveCount(0);
    expect(calls).toBe(2);
  });
});

// The same for the login's email links and for signup.
test.describe("the login's and signup's emails", () => {
  // WebKit can't route a page's requests while a service worker is running.
  test.use({ serviceWorkers: "block" });

  test("the email code step shows at once, and a failed send shows there", async ({ page, seed }) => {
    let release: () => void = () => {};
    let reached: () => void = () => {};
    const held = new Promise<void>((resolve) => (reached = resolve));
    let calls = 0;
    await page.route("**/api/auth/magic-link", async (route) => {
      calls += 1;
      if (calls === 1) {
        await new Promise<void>((resolve) => {
          release = resolve;
          reached();
        });
        await route.fulfill({ status: 429, json: { code: "RATE_LIMITED", message: "" } });
      } else await route.continue();
    });
    await open(page, "/login");
    await page.getByLabel(he.fields.email).fill(seed.people.dana);
    await page.getByRole("button", { name: he.login.magicLink }).click();

    await expect(page.getByText(he.login.linkSent)).toBeVisible();
    const again = page.getByRole("button", { name: he.signup.resend });
    await expect(again).toBeDisabled();
    await held;
    release();
    await expect(page.getByText(he.common.rateLimited)).toBeVisible();
    await again.click();
    await expect(page.getByText(he.signup.resent)).toBeVisible();
    await expect(page.getByText(he.common.rateLimited)).toHaveCount(0);
    expect(calls).toBe(2);
  });

  test("a common password sends signup back to the form, with the reason", async ({ page, seed }) => {
    await loginAs(page, seed, "avi", "/admin/members");
    await page.getByRole("button", { name: he.admin.members.invite }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("button", { name: he.admin.invite.create }).click();
    const link = (await sheet.getByText(/\/invite#/).textContent())!.trim();
    await dropSession(page);

    await page.goto(link);
    await page.getByRole("link", { name: he.invite.continue }).click();
    await page.getByLabel(he.fields.email).fill("noa@example.org");
    await page.getByLabel(he.signup.passwordOptional).fill("1234567890");
    await page.getByRole("button", { name: he.signup.createAccount }).click();
    await expect(page.getByText(he.signup.passwordCommon)).toBeVisible();
    await expect(page.getByLabel(he.fields.email)).toHaveValue("noa@example.org");
  });
});

// CR-1: the code in the email works where the link can't. Only an invite opens the
// account step (open issue 13).
test("signup from an invite, confirmed with the code from the email", async ({ page, seed }) => {
  const email = "tal@example.org";
  await loginAs(page, seed, "avi", "/admin/members");
  await page.getByRole("button", { name: he.admin.members.invite }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: he.admin.invite.create }).click();
  const link = (await sheet.getByText(/\/invite#/).textContent())!.trim();
  await dropSession(page);

  await page.goto(link);
  await page.getByRole("link", { name: he.invite.continue }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await page.getByLabel(he.fields.email).fill(email);
  const sent = page.waitForResponse("**/api/auth/signup");
  await page.getByRole("button", { name: he.signup.createAccount }).click();
  await expect(page.getByText(he.signup.checkEmailTitle)).toBeVisible();
  await expectAccessible(page);
  await sent;
  const { code } = await lastEmail(page, email);
  await page.getByLabel(he.fields.emailCode).fill(code);
  await page.getByRole("button", { name: he.emailCode.submit }).click();
  await expect(page.getByText(he.signup.detailsTitle)).toBeVisible();
});

// CR-5: the second factor can't be skipped by a reload or by an email link.
test("with a second factor, the password alone opens nothing", async ({ page, seed }) => {
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(seed.people.avi);
  await page.getByLabel(he.fields.password).fill(seed.password);
  await page.getByRole("button", { name: he.login.submit }).click();
  await expect(page.getByLabel(he.fields.mfaCode)).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("valet.session"))).toBeNull();
  const sessionCookies = (await page.context().cookies()).filter((cookie) => cookie.name.startsWith("valet_"));
  expect(sessionCookies).toEqual([]);

  await page.reload();
  await expect(page.getByRole("button", { name: he.login.submit })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/\/welcome$/);
});

test("with a second factor, an email code stops at the code step", async ({ page, seed }) => {
  await open(page, "/login");
  await page.getByLabel(he.fields.email).fill(seed.people.avi);
  const sent = page.waitForResponse("**/api/auth/magic-link");
  await page.getByRole("button", { name: he.login.magicLink }).click();
  await expect(page.getByText(he.login.linkSent)).toBeVisible();
  await sent;
  const { code } = await lastEmail(page, seed.people.avi);
  await page.getByLabel(he.fields.emailCode).fill(code);
  await page.getByRole("button", { name: he.emailCode.submit }).click();

  await expect(page.getByRole("heading", { name: he.mfa.title })).toBeVisible();
  await expect(page.getByText(he.header.hello("אבי"))).toHaveCount(0);
  await expectAccessible(page);
  await page.reload();
  await page.getByLabel(he.fields.mfaCode).fill(seed.totp);
  await page.getByRole("button", { name: he.mfa.verify }).click();
  await expect(page.getByText(he.header.hello("אבי"))).toBeVisible();
});

// Open issue 16: the API refuses an admin's one-step session everywhere, so a new admin
// sets up the second factor before home, not after errors on it.
test("an admin without a second factor sets one up before home", async ({ page, seed }) => {
  const forgot = await page.request.post(`${E2E_API}/__e2e/forget-factor`, { params: { person: "avi" } });
  expect(forgot.ok()).toBe(true);
  await loginAs(page, seed, "avi", "/");

  await expect(page.getByText(he.mfa.whyAdmin)).toBeVisible();
  await expect(page.getByText(he.header.hello("אבי"))).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole("button", { name: he.mfa.start }).click();
  await expect(page.getByText(he.mfa.scan)).toBeVisible();
  // The QR code loads: Supabase sends raw SVG, which the API turns into a data URI.
  const qr = page.getByRole("img", { name: he.mfa.qrAlt });
  await expect.poll(() => qr.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.getByLabel(he.fields.mfaCode).fill(seed.totp);
  await page.getByRole("button", { name: he.mfa.verify }).click();
  await expect(page.getByText(he.header.hello("אבי"))).toBeVisible();
});
