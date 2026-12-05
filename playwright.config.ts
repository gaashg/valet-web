// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { defineConfig, devices } from "@playwright/test";

import { API_PORT, E2E_API as API, E2E_WEB as WEB, WEB_PORT } from "./e2e/env";

// End-to-end tests: the production build of this app, against the real API with a
// throwaway database (../parking-api/devtools/e2e_server.py). Supabase Auth, email
// and push are the API's in-memory fakes. See e2e/README.md.

const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e",
  // One database, emptied and seeded before each test.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: WEB,
    locale: "he-IL",
    timezoneId: "Asia/Jerusalem",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // "chromium" runs the full browser headless; the separate headless shell isn't installed.
    { name: "android", use: { ...devices["Pixel 7"], channel: "chromium" } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    // A phone in another zone (CR-31). Times are still shown in Israel's, so the
    // expected texts are the same: a time read from the phone's own zone fails here.
    {
      name: "abroad",
      use: { ...devices["Pixel 7"], channel: "chromium", timezoneId: "America/New_York" },
      testMatch: /(booking|owner|guest-admin)\.spec\.ts$/,
    },
  ],
  webServer: [
    {
      command: `uv run python -m devtools.e2e_server --port ${API_PORT} --web ${WEB}`,
      cwd: "../parking-api",
      url: `${API}/api/health`,
      reuseExistingServer: !CI,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      // Rewrites are fixed at build time, so the build must point at the e2e API.
      command: `npm run build && npx next start -p ${WEB_PORT}`,
      env: { API_ORIGIN: API, NEXT_TELEMETRY_DISABLED: "1" },
      url: `${WEB}/welcome`,
      reuseExistingServer: !CI,
      timeout: 300_000,
    },
  ],
});
