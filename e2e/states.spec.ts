// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Page, Route } from "@playwright/test";

import { he } from "../src/strings/he";

import { expect, expectAccessible, expectHeadings, expectPhoneLayout, loginAs, test, tokenFor } from "./fixtures";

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
  await expect(page.getByRole("region", { name: he.home.freeNow })).toBeVisible();
});

test("home still shows when the free count fails", async ({ page, seed }) => {
  // A building whose longest booking is shorter than home's window answers this (CR-2).
  await page.route("**/api/search**", (route) =>
    route.fulfill({ status: 422, contentType: "application/json", body: '{"code":"BOOKING_TOO_LONG"}' }),
  );
  await loginAs(page, seed, "dana", "/");
  const free = page.getByRole("region", { name: he.home.freeNow });
  await expect(free.getByText(he.home.freeNowUnknown)).toBeVisible();
  await expect(free.getByRole("link", { name: he.home.toSearch })).toBeVisible();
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

// CR-17: search finds nothing free, but the request says there is. Once is a spot
// published meanwhile; twice, the form stops and sends the person to search.
test("a request that search and the server disagree on stops after one retry", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/requests/new");
  await expect(page.getByRole("heading", { name: he.requests.newHeading(seed.building) })).toBeVisible();
  let searches = 0;
  let requests = 0;
  await page.route("**/api/search**", async (route) => {
    searches += 1;
    const answer = await route.fetch();
    route.fulfill({ response: answer, json: { ...(await answer.json()), spots: [] } });
  });
  await page.route(/\/api\/requests$/, (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    requests += 1;
    return route.fulfill({ status: 409, contentType: "application/json", body: '{"code":"SPOTS_AVAILABLE"}' });
  });

  await page.getByRole("button", { name: he.requests.send }).click();
  await expect(page.getByText(he.errors.SPOTS_AVAILABLE)).toBeVisible();
  await expect(page.getByRole("link", { name: he.requests.toSearch })).toBeVisible();
  await expect(page.getByRole("button", { name: he.requests.send })).toBeEnabled();
  expect([searches, requests]).toEqual([2, 2]);
  await expectAccessible(page);
});

/** Let a call reach the server, then lose its answer on the way back, as a weak signal can. */
async function loseTheAnswer(route: Route): Promise<void> {
  await route.fetch();
  await route.abort("internetdisconnected");
}

/** Lose the answer to the first POST that matches, and record every POST's idempotency key. */
async function loseFirstAnswer(page: Page, url: RegExp): Promise<(string | undefined)[]> {
  const keys: (string | undefined)[] = [];
  await page.route(url, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    keys.push(route.request().headers()["idempotency-key"]);
    return keys.length === 1 ? loseTheAnswer(route) : route.fallback();
  });
  return keys;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// CR-4: the booking reached the server, but its answer was lost. The retry sends the
// same key, and the server answers with the first booking instead of booking spot 15.
test("a booking whose answer was lost is booked once", async ({ page, seed }) => {
  const keys = await loseFirstAnswer(page, BOOKINGS);
  await loginAs(page, seed, "dana", "/search");
  await page.getByRole("button", { name: new RegExp(he.spot("12")) }).click();
  await page.getByRole("button", { name: he.search.book(1) }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: he.book.confirm }).click();
  await expect(sheet.getByText(he.common.network)).toBeVisible();

  await sheet.getByRole("button", { name: he.book.confirm }).click();
  await expect(sheet.getByText(he.book.doneTitle)).toBeVisible();
  await expect(sheet.getByText("נועה")).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toMatch(UUID);
  expect(keys[1]).toBe(keys[0]);

  const token = await tokenFor(page, seed, "dana");
  const mine = await page.request.get("/api/bookings", { headers: { authorization: `Bearer ${token}` } });
  const { bookings } = (await mine.json()) as { bookings: { number: string }[] };
  expect(bookings.map((b) => b.number)).toEqual(["12"]);
});

test.describe("nothing free", () => {
  test.use({ freeMinutes: 0 });

  // CR-4: a request whose answer was lost is sent again, and nobody is asked twice.
  test("a request whose answer was lost is sent once", async ({ page, seed }) => {
    const keys = await loseFirstAnswer(page, /\/api\/requests$/);
    await loginAs(page, seed, "dana", "/requests/new");
    await page.getByRole("button", { name: he.requests.send }).click();
    await expect(page.getByText(he.common.network)).toBeVisible();

    await page.getByRole("button", { name: he.requests.send }).click();
    await expect(page).toHaveURL(/\/requests\/[0-9a-f-]{36}$/);

    const token = await tokenFor(page, seed, "dana");
    const overview = await page.request.get("/api/requests", { headers: { authorization: `Bearer ${token}` } });
    const { mine } = (await overview.json()) as { mine: { id: string }[] };
    expect(mine.map((r) => r.id)).toEqual([page.url().split("/").pop()]);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toMatch(UUID);
    expect(keys[1]).toBe(keys[0]);
  });
});

// The calendar ends at the building's days ahead. A date typed past it is marked on the
// field as it is chosen, and "send" takes the person there without asking the server.
test("a date too far ahead is marked on its field, and nothing is sent", async ({ page, seed }) => {
  let searches = 0;
  await page.route("**/api/search**", (route) => {
    searches += 1;
    return route.continue();
  });
  await loginAs(page, seed, "dana", "/requests/new");
  await page.getByRole("radio", { name: he.search.date }).click();
  const date = page.getByLabel(he.search.dateField);
  const last = await date.getAttribute("max");
  expect(last).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  const after = new Date(`${last}T12:00:00Z`);
  after.setUTCDate(after.getUTCDate() + 1);

  await date.fill(after.toISOString().slice(0, 10));
  await expect(date).toHaveAttribute("aria-invalid", "true");
  const [tooFar = ""] = he.search.tooFar("|").split("|");
  await expect(date).toHaveAccessibleDescription(new RegExp(`^${tooFar}`));
  await expectAccessible(page);

  await page.getByRole("button", { name: he.requests.send }).click();
  await expect(date).toBeFocused();
  expect(searches).toBe(0);

  await date.fill(last!);
  await expect(date).not.toHaveAttribute("aria-invalid", "true");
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
  await expect(page.getByRole("region", { name: he.home.freeNow })).toBeVisible();
  const banner = page.getByRole("status").filter({ hasText: he.offline.detail });
  await context.setOffline(true);
  await expect(banner).toBeVisible();
  await expectAccessible(page);
  await context.setOffline(false);
  await expect(banner).toHaveCount(0);
});

// CR-29: offline, what would call the server is off, and nothing waits for a timeout.
test("offline: the settings switches and buttons are off until the connection is back", async ({ context, page, seed }) => {
  await loginAs(page, seed, "dana", "/settings");
  const switches = page.getByRole("switch");
  await expect(switches.first()).toBeEnabled();
  const count = await switches.count();
  expect(count).toBeGreaterThan(0);
  await context.setOffline(true);
  for (let i = 0; i < count; i++) await expect(switches.nth(i)).toBeDisabled();
  await context.setOffline(false);
  await expect(switches.first()).toBeEnabled();
});

test("offline: the guest page turns its button off and says why", async ({ context, page, seed }) => {
  void seed;
  const view = {
    released: false,
    building: "בניין הבדיקות",
    booker: "דנה",
    instructions: "",
    address: "",
    spots: [
      {
        booking_id: "b-1",
        number: "3",
        floor: "-1",
        entrance: null,
        start: new Date().toISOString(),
        end: new Date(Date.now() + 3 * 3_600_000).toISOString(),
        state: "free",
        claimed_at: null,
        can_vacate: false,
      },
    ],
    plans: [],
  };
  await page.route("**/api/pass/view", (route) => route.fulfill({ json: view }));
  await page.goto(`/g#${"a".repeat(22)}`);
  const card = page.locator("#spot-b-1");
  const park = card.getByRole("button", { name: he.guests.park });
  await expect(park).toBeEnabled();
  await expect(card.getByText(he.guests.offline)).toHaveCount(0);

  await context.setOffline(true);
  await expect(park).toBeDisabled();
  await expect(card.getByText(he.guests.offline)).toBeVisible();
  await expectAccessible(page);

  await context.setOffline(false);
  await expect(park).toBeEnabled();
  await expect(card.getByText(he.guests.offline)).toHaveCount(0);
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

  // The privacy policy, from the about page (DR-16).
  await page.getByRole("link", { name: he.privacy.link }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(he.privacy.title);
  await expect(page).toHaveTitle(`${he.privacy.title} · ${he.appName}`);
  await expectHeadings(page);
  await expectPhoneLayout(page);
  await expectAccessible(page);
});

test.describe("the offline shell (CR-11)", () => {
  test.use({ serviceWorkers: "allow" });

  /** [cache name, path] for every stored response. */
  const stored = (page: import("@playwright/test").Page) =>
    page.evaluate(async () => {
      const found: [string, string][] = [];
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) found.push([name, new URL(request.url).pathname]);
      }
      return found;
    });

  test("keeps the shell's pages but not a request's, and opens them offline", async ({ context, page, seed }) => {
    const REQUEST = "/requests/00000000-0000-4000-8000-000000000000";
    await loginAs(page, seed, "dana", "/");
    await expect(page.getByRole("region", { name: he.home.freeNow })).toBeVisible();
    // The worker takes over open pages once it's active. A page that loaded while it
    // was activating can miss that (clients.claim() saw no such client yet) and is
    // only controlled from its next load, so load it again.
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    if (!(await page.evaluate(() => navigator.serviceWorker.controller !== null))) await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    // Its URL carries the build, which names the caches.
    expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toMatch(/\/sw\.js\?v=[A-Za-z0-9]+$/);
    await page.goto("/search");
    await page.goto(REQUEST);
    await expect.poll(async () => (await stored(page)).filter(([, path]) => path === "/search").length).toBe(1);

    const entries = await stored(page);
    expect(entries.filter(([, path]) => path.startsWith("/requests/"))).toEqual([]);
    expect(entries.filter(([name]) => !/^valet-(static|pages)-[A-Za-z0-9]+$/.test(name))).toEqual([]);
    expect(entries.filter(([, path]) => path === "/offline").map(([name]) => name.split("-")[1])).toEqual(["pages"]);

    await context.setOffline(true);
    const offlinePage = page.getByRole("heading", { name: he.offline.pageTitle, exact: true });
    await page.goto("/search");
    await expect(page.getByRole("status").filter({ hasText: he.offline.detail })).toBeVisible();
    await expect(offlinePage).toHaveCount(0);
    await page.goto(REQUEST);
    await expect(offlinePage).toBeVisible();
  });
});

// CR-22: what a failed action says stays until it's read.
test("a failed 'פיניתי' stays in its sheet, and trying again works", async ({ page, seed }) => {
  const token = await tokenFor(page, seed, "dana");
  const search = await page.request.get("/api/search", {
    headers: { authorization: `Bearer ${token}` },
    params: { start: new Date().toISOString(), end: new Date(Date.now() + 3_600_000).toISOString() },
  });
  const { start, end } = (await search.json()) as { start: string; end: string };
  const booked = await page.request.post("/api/bookings", {
    headers: { authorization: `Bearer ${token}` },
    data: { spot_ids: [seed.spots["12"]], start, end },
  });
  expect(booked.ok(), await booked.text()).toBe(true);

  const VACATE = "**/api/bookings/*/vacate";
  await page.route(VACATE, (route) => route.abort("internetdisconnected"));
  await page.clock.install();
  await loginAs(page, seed, "dana", "/history");
  await page.getByRole("button", { name: he.vacate.button }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: he.vacate.confirmButton }).click();
  const failed = sheet.getByRole("alert");
  await expect(failed).toHaveText(he.common.network);
  await page.clock.fastForward("01:00");
  await expect(failed).toBeVisible();

  await page.unroute(VACATE);
  await sheet.getByRole("button", { name: he.vacate.confirmButton }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: he.vacate.done("12") })).toBeVisible();
});

test("an error toast interrupts, and waits while it's pointed at or the app is away", async ({ page, seed }) => {
  await page.clock.install();
  await loginAs(page, seed, "dana", "/");
  const occupied = page.getByRole("button", { name: he.home.occupied });
  await expect(occupied).toBeEnabled();
  await page.route(/\/api\/availability$/, (route) => route.abort("internetdisconnected"));
  await occupied.click();
  const toast = page.getByRole("alert").filter({ hasText: he.common.network });
  await expect(toast).toBeVisible();
  // Eight seconds for an error: still there after four.
  await page.clock.fastForward(4000);
  await expect(toast).toBeVisible();

  await toast.hover();
  await page.clock.fastForward(30_000);
  await expect(toast).toBeVisible();
  await page.mouse.move(1, 1);

  const away = (state: "hidden" | "visible") =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await away("hidden");
  await page.clock.fastForward(30_000);
  await expect(toast).toBeVisible();
  await away("visible");

  await page.clock.fastForward(4100);
  await expect(toast).toHaveCount(0);
});
