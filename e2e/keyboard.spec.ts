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

import { expect, loginAs, test } from "./fixtures";

// The keyboard (and switch access): every control is reached with Tab, shows where the
// focus is, and a sheet keeps the focus inside until it closes (WCAG 2.1.1, 2.4.3, 2.4.7).

// Safari tabs only to form controls unless a setting is on, and iPhones use Full
// Keyboard Access instead. So this runs on Android only.
test.skip(({ browserName }) => browserName === "webkit", "Tab skips links in WebKit by default");

type Stop = { name: string; visible: boolean };

/** Tab through the page, and for each stop say whether focus changes how it looks. */
async function tabStops(page: Page, max = 40): Promise<Stop[]> {
  const stops: Stop[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const look = (s: CSSStyleDeclaration) => `${s.outlineStyle} ${s.outlineWidth} ${s.boxShadow}`;
      const focused = look(getComputedStyle(el));
      // The same element without the focus: copy it, unfocused, next to it.
      const copy = el.cloneNode(true) as HTMLElement;
      copy.removeAttribute("id");
      el.after(copy);
      const plain = look(getComputedStyle(copy));
      copy.remove();
      const path: string[] = [];
      for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
        path.unshift(`${node.tagName}${[...(node.parentElement?.children ?? [])].indexOf(node)}`);
      }
      const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40) || el.tagName;
      return { key: path.join("/"), name, visible: focused !== plain };
    });
    if (!stop || seen.has(stop.key)) break;
    seen.add(stop.key);
    stops.push({ name: stop.name, visible: stop.visible });
  }
  return stops;
}

test("home: every control is reached, and shows the focus", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/");
  await expect(page.getByRole("link", { name: he.home.find })).toBeVisible();
  const stops = await tabStops(page);
  expect(stops.map((s) => s.name).join(" | ")).toContain(he.home.find);
  expect(stops.map((s) => s.name).join(" | ")).toContain(he.nav.history);
  expect(stops.filter((s) => !s.visible).map((s) => s.name), "stops without a visible focus").toEqual([]);
});

test("search and book with the keyboard only; the sheet keeps the focus", async ({ page, seed }) => {
  await loginAs(page, seed, "dana", "/search");
  const spot = page.getByRole("button", { name: new RegExp(he.spot("12")) });
  await expect(spot).toBeVisible();
  const stops = await tabStops(page);
  expect(stops.filter((s) => !s.visible).map((s) => s.name), "stops without a visible focus").toEqual([]);

  await spot.focus();
  await page.keyboard.press("Enter");
  await expect(spot).toHaveAttribute("aria-pressed", "true");
  const book = page.getByRole("button", { name: he.search.book(1) });
  await book.focus();
  await page.keyboard.press("Enter");

  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await sheet.evaluate((el) => el.contains(document.activeElement)), "the focus stays in the sheet").toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(book).toBeFocused();
});
