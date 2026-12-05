# End-to-end tests

Playwright drives this app's **production build** on two phones (and a third in another
time zone), against the **real API**
with a throwaway database. They check the main flows, the error and empty screens, the
phone layout (right to left, no sideways scrolling) and accessibility (axe, WCAG 2.2 AA).

| Project | Browser | Device |
| --- | --- | --- |
| `android` | Chromium (`channel: "chromium"`, the full browser headless) | Pixel 7 |
| `iphone` | WebKit | iPhone 15 |
| `abroad` | Chromium | Pixel 7 in `America/New_York`, only `booking`, `owner` and `guest-admin` (CR-31) |

`abroad` expects the same texts: the app shows Israel's times wherever the phone is, so a
time read from the phone's own zone fails there. A second phone in a test (`browser.newContext`)
takes the project's `timezoneId` fixture.

## How it runs

- **API:** `../parking-api/devtools/e2e_server.py` on `127.0.0.1:8100`. It is the real
  FastAPI app and database code. Supabase Auth, email and push are the in-memory fakes
  from the API's tests (the two-step code is always `123456`). It adds two routes, only
  there: `POST /__e2e/reset` empties the database and seeds a building, and
  `GET /__e2e/email` returns the last auth email sent to an address.
- **Database:** locally, a throwaway server in a temp folder, from the portable PostgreSQL
  binaries in `../.tools/pgsql/bin` (or `PG_BIN_DIR`), removed on exit. In CI, the `postgres:17` service through `E2E_DATABASE_URL` (its
  database name must contain `e2e`).
- **Web:** `npm run build` with `API_ORIGIN=http://127.0.0.1:8100` (rewrites are fixed at
  build time), then `next start` on port 3100.
- **Seed** (every test starts from it): the building "בניין הבדיקות" with join code
  `BLDG2345` and spots 7, 12 and 15. Dana (spot 7), Noa (spot 12, free from now for
  4 hours; `test.use({ freeMinutes: 0 })` for nothing free), Avi (building admin, with a
  two-step factor) and Ron (pending). One worker, because there is one database.

## Commands

```sh
npm run e2e                                       # everything, all three projects
npx playwright test e2e/booking.spec.ts           # one file
npx playwright test --project=android             # one phone
npx playwright test --ui                          # step through, with the browser
```

- Playwright starts both servers, or reuses them if they are already running on
  8100 and 3100. **After changing app code, stop the web server** (or let Playwright start
  it), or the old build is tested.
- The browsers were installed with `npx playwright install --no-shell chromium webkit`.
  The separate headless shell isn't used.

## Writing tests

- Use `test`, `expect` and the helpers from `./fixtures`, and the strings from
  `src/strings/he.ts`, never Hebrew copied into the test (names from the seed are fine).
- `loginAs(page, seed, "dana", "/path")` logs in through the API. Use `open(page, path)`
  before typing into a form on a page you load directly: WebKit drops what is typed
  before React has hydrated.
- `page.route()` must be set before the page loads: Home already calls `/api/search` and
  `/api/bookings`. Specs that route requests block the service worker
  (`test.use({ serviceWorkers: "block" })`): WebKit doesn't route requests while one runs.
- End each new screen with `expectAccessible(page)`, and the first visit to a screen with
  `expectPhoneLayout(page)`.

| File | What |
| --- | --- |
| `auth.spec.ts` | welcome, login, a wrong password, signup with the building code |
| `booking.spec.ts` | home, search and book, the owner's contact only after booking, "פיניתי", a spot taken a moment ago, nothing free |
| `owner.spec.ts` | publish free time, a neighbour sees it; the owner sees the booker |
| `guest-admin.spec.ts` | the guest link (park and vacate, a broken link), the admin with two steps approves a resident, a resident kept out of admin |
| `states.spec.ts` | no connection, server down, a server error, offline, empty screens, /about |
| `keyboard.spec.ts` | Android only: every Tab stop on home and search shows the focus; the booking sheet keeps the focus and gives it back |
| `screens.spec.ts` | the admin screens, a suspended resident, a request answered from an owner's home, the profile sheet, a new password |
