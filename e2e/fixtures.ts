// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";

import { E2E_API } from "./env";

/** What /__e2e/reset seeded (parking-api/devtools/e2e_server.py). */
export type Seed = {
  password: string;
  totp: string;
  join_code: string;
  building: string;
  people: Record<"dana" | "noa" | "avi" | "ron", string>;
  spots: Record<"7" | "12" | "15", string>;
};
export type Person = keyof Seed["people"];

type Fixtures = {
  /** A fresh building: Dana (spot 7), Noa (spot 12, free for 4 hours), Avi (admin), Ron (pending). */
  seed: Seed;
  /** Seed options, set with test.use(). */
  freeMinutes: number;
};

export const test = base.extend<Fixtures>({
  freeMinutes: [240, { option: true }],
  // Not named "use": the React hooks lint rule would take it for React's use().
  seed: async ({ request, freeMinutes }, provide) => {
    const response = await request.post(`${E2E_API}/__e2e/reset?free_minutes=${freeMinutes}`);
    expect(response.ok(), "the e2e API is running (devtools/e2e_server.py)").toBe(true);
    await provide((await response.json()) as Seed);
  },
});

export { expect };

/**
 * Open a server-rendered page and wait until React has hydrated its form. Typing
 * earlier is lost: hydration resets controlled fields (seen on WebKit).
 */
export async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForFunction(() => {
    const field = document.querySelector("main input, main button");
    return field !== null && Object.keys(field).some((key) => key.startsWith("__reactProps$"));
  });
}

/**
 * Log in through the API, with the second factor for someone who has one (CR-5),
 * the way the app does: the session goes into the browser's cookies (page.request
 * shares them), and its hint into localStorage (lib/session.ts).
 */
export async function loginAs(page: Page, seed: Seed, who: Person, path = "/"): Promise<void> {
  const headers = { "x-session": "cookie" };
  const response = await page.request.post("/api/auth/login", {
    headers,
    data: { email: seed.people[who], password: seed.password },
  });
  expect(response.ok()).toBe(true);
  let answer = (await response.json()) as { access_token: string | null; aal: string; mfa_factor_id: string | null };
  if (answer.aal === "aal1" && answer.mfa_factor_id) {
    // Still needs the code: these tokens come in the answer, and the code's answer sets the cookies.
    const verified = await page.request.post("/api/auth/mfa/verify", {
      headers: { ...headers, authorization: `Bearer ${answer.access_token}` },
      data: { factor_id: answer.mfa_factor_id, code: seed.totp },
    });
    expect(verified.ok()).toBe(true);
    answer = await verified.json();
  }
  expect(answer.access_token).toBeNull();
  const session = JSON.stringify(answer);
  await page.goto("/about");
  await page.evaluate((value) => window.localStorage.setItem("valet.session", value), session);
  await page.goto(path);
}

/** Forget the session on this browser without logging it out on the server. */
export async function dropSession(page: Page): Promise<void> {
  await page.evaluate(() => window.localStorage.removeItem("valet.session"));
  await page.context().clearCookies();
}

/** An access token for calls a test makes as someone else, through the API. */
export async function tokenFor(page: Page, seed: Seed, who: Person): Promise<string> {
  const response = await page.request.post("/api/auth/login", {
    data: { email: seed.people[who], password: seed.password },
  });
  expect(response.ok()).toBe(true);
  const answer = (await response.json()) as { access_token: string; aal: string; mfa_factor_id: string | null };
  if (answer.aal === "aal2" || !answer.mfa_factor_id) return answer.access_token;
  // An admin: the API refuses a one-step session on every route (open issue 16).
  const verified = await page.request.post("/api/auth/mfa/verify", {
    headers: { authorization: `Bearer ${answer.access_token}` },
    data: { factor_id: answer.mfa_factor_id, code: seed.totp },
  });
  expect(verified.ok()).toBe(true);
  return ((await verified.json()) as { access_token: string }).access_token;
}

/** The last auth email the fake Supabase "sent" to this address. */
export async function lastEmail(page: Page, to: string): Promise<{ type: string; token_hash: string; code: string }> {
  const response = await page.request.get(`${E2E_API}/__e2e/email`, { params: { to } });
  expect(response.ok()).toBe(true);
  return response.json();
}

/** The last email the API itself sent to this address (not Supabase's), and the 6-digit code in it. */
export async function lastMail(page: Page, to: string): Promise<{ subject: string; text: string; code: string }> {
  const response = await page.request.get(`${E2E_API}/__e2e/mail`, { params: { to } });
  expect(response.ok()).toBe(true);
  return response.json();
}

/** WCAG 2.2 AA, by axe (2.2 adds target-size, CR-31). Fails with the list of problems. */
export async function expectAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const problems = results.violations.flatMap((v) =>
    v.nodes.map((n) => {
      const why = (n.failureSummary ?? "").split("\n").slice(1).join(" ").trim();
      return `${v.id} (${v.impact}) at ${n.target.join(" ")}: ${why} | ${n.html.slice(0, 160)}`;
    }),
  );
  expect(problems, "accessibility problems").toEqual([]);
}

/**
 * One h1, and no level skipped below it (axe's best-practice heading rules, which
 * expectAccessible's WCAG tags leave out; CR-24).
 */
export async function expectHeadings(page: Page): Promise<void> {
  await expect(page.locator("h1")).toHaveCount(1);
  const results = await new AxeBuilder({ page }).withRules(["page-has-heading-one", "heading-order"]).analyze();
  const problems = results.violations.flatMap((v) => v.nodes.map((n) => `${v.id} at ${n.target.join(" ")}: ${n.html.slice(0, 120)}`));
  expect(problems, "heading problems").toEqual([]);
}

/** Right to left, Hebrew, and nothing wider than the phone. */
export async function expectPhoneLayout(page: Page): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "no sideways scrolling").toBeLessThanOrEqual(0);
}
