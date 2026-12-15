# parking-web

The web app (PWA) for שכנייה. The project-wide rules are in `../CLAUDE.md`, and the design is in `../docs/design.md`. Progress is tracked in `../PROGRESS.md`. This file covers only this app.

This repo is `github.com/gaashg/valet-web` (public). The server is a separate repo, `github.com/gaashg/valet-api`, checked out next to this one as `../parking-api`. The docs folder and `PROGRESS.md` sit in the parent folder, outside both repos.

## Commands

All commands run from this folder.

| What | Command |
| --- | --- |
| Install dependencies (from the lock file) | `npm ci` |
| Run locally | `npm run dev` (http://localhost:3000; `/api` goes to the API at `http://127.0.0.1:8000`) |
| Lint | `npm run lint` |
| Type check | `npm run typecheck` |
| Unit tests | `npm test` |
| End-to-end tests (two phones) | `npm run e2e` (builds the app, starts `../parking-api/devtools/e2e_server.py` and a throwaway PostgreSQL; see `e2e/README.md`) |
| Production build | `npm run build`, then `npm start` |
| Regenerate the API types | `npm run gen:api` (needs `uv sync` in `../parking-api`) |
| Add the license header where it is missing | `node scripts/license-headers.mjs` (`--check` only lists) |
| Regenerate the app icons | `npm run gen:icons [path/to.svg [#background]]` (default: `../docs/icons/oblique-low.svg` on `#161616`) |
| Regenerate the privacy policy page's text | `npm run gen:privacy` (from `../docs/privacy-policy.md`) |

- Ask before adding any package: every download needs approval. Packages already in `package.json` can be installed with `npm ci`.
- Run the API alongside: `uv run uvicorn app.main:app --reload` in `../parking-api`.

## Versions

- Next.js 16 (App Router, Turbopack). Its docs are bundled in `node_modules/next/dist/docs/`. Read them before using an API you are unsure of: `cookies()` is async, `next build` no longer lints, and middleware is now called "proxy".
- React 19, Tailwind 4 (CSS config, no `tailwind.config`), Vitest.
- TypeScript stays on 5.x, because `openapi-typescript` needs `^5`. ESLint stays on 9.x, because the Next plugins need it.
- Node 24 (`engines` in `package.json`, and CI).

## Layout

```
src/
  app/
    layout.tsx          <html lang="he" dir="rtl" data-theme> from the theme cookie, the
                        theme-color, ThemeProvider, each theme's fonts, toaster, service worker
    globals.css         theme tokens under one [data-theme] block per theme, mapped to
                        Tailwind in @theme inline; the page and paper text contexts; the
                        toy:, flat:, ticket:, seventies: and meter: variants; border-ink
    manifest.ts         the PWA manifest
    (auth)/             screens without the tab bar: welcome, login, signup (3 steps),
                        invite, auth/confirm, pending, inactive, reset-password, consent
                        (agree to the privacy policy, DR-16), email-change (a new
                        address from an admin's one-time link, /email-change#<token>; it
                        also opens a blocked account), not-me (the old address's link
                        after a change, /not-me#<token>: blocks the account, decision 31)
    (app)/              the app shell (header + tabs) for active residents: /, /search,
                        /my-spot, /history, /notifications (the bell), /settings,
                        /occupied/[id] (a "my spot is taken" report), /requests (building
                        requests: the list, /requests/new, /requests/[id])
    (manage)/           admin areas behind ManageShell (role check + two-factor):
                        /admin (dashboard, members, spots, maps, messages, settings and
                        settings/log), /system (usage, retention, building admins)
    g/                  the guest page: /g#<token>, no account, no tab bar
    about/              public: license notices, source links and the credits NOTICE requires
    privacy/            public: the privacy policy, from src/strings/privacy.he.ts
    offline/            the page the service worker shows when offline
  components/
    ui/                 shadcn/ui-style primitives, written here: button, input, label,
                        sheet, textarea, toast
    admin/              admin sheets and editors: invite, spot, list import, plan marking,
                        the building's name (a new building's first step, and the settings),
                        the one-time email link with its share buttons
    manage-shell.tsx    header and tabs of the admin areas; useManage(), ScreenTitle; asks
                        a new building's admin for its name before the tabs
    mfa-gate.tsx        sets up or verifies TOTP to reach aal2, or a new code after 2 hours
    fresh-code.tsx      useFreshCode(): asks for a new code when an action answers
                        MFA_FRESH_REQUIRED, then runs it again (open issue 21)
    confirm-sheet.tsx   "are you sure" bottom sheet
    publish-sheet.tsx   publish free time: now, a date or every week, with a day preview
    book-sheet.tsx      confirm a booking, then the owner's contact buttons, the plan,
                        "הוספה ליומן" and "לבטל את ההזמנה" (25 seconds)
    booked-plan.tsx     the floor plan with my booked spots marked, read-only
    extend-sheet.tsx    "להאריך", up to the booking's extend_until
    reason-sheet.tsx    the fixed cancel reasons, for owners
    shorten-sheet.tsx   "לקצר": a later start or an earlier end for free time
    my-details.tsx      name and phone with "עריכת הפרטים" (settings, pending), and
                        "הורדת המידע שלי" (the export as a JSON file)
    day-timeline.tsx    one day as a bar: free, booked and a new window; HourScale
    contact-buttons.tsx WhatsApp, SMS and call for the other side of a booking
    period-fields.tsx   day chips, from and to, and the quantity picker (search, requests)
    offer-sheet.tsx     "החנייה שלי פנויה": pick the spot, confirm, publish and book at once
    request-card.tsx    home's card for requests: my own open ones first (everyone), then
                        the building's (owners)
    share-sheet.tsx     share a guest link or remind the guest; SharePanel inside book-sheet
    guest-page.tsx      the guest's screen: spots, the plan, arrival, "חניתי כאן", "פיניתי"
    switch-row.tsx      an on/off setting row
    vacate-button.tsx   "פיניתי" with its confirmation
    delete-account.tsx  "מחיקת החשבון" with what it ends, and a confirm sheet
    logout-everywhere.tsx "להתנתק מכל המכשירים", with a confirm sheet
    email-change.tsx    the email in the settings, "החלפת כתובת המייל": a code from each
                        address, what changes, and the 7 days' lock
    consent-boxes.tsx   "18 or older" and "I read the privacy policy" (signup, /consent)
    toy-car.tsx         the toy car and the road strip of the home card
    ticket.tsx          the "כרטיס חניון" notches and tear line (hidden in other themes)
    meter.tsx           the "מדחן" dial and curb stripes
    theme-picker.tsx    the theme choice in the settings, with a small preview of each
    app-shell.tsx       header, profile sheet, tab bar; useCurrentMe()
    auth-screen.tsx     the card layout for (auth) screens, with the link to /about
    about-link.tsx      the link to /about (auth screens and the guest page)
    stale-banner.tsx    "המסך לא עודכן" with a retry, when a reload failed
  lib/
    api/schema.d.ts     GENERATED from the API's OpenAPI. Never edit by hand.
    api/client.ts       `api` (openapi-fetch): session cookies, refresh, retry; `run()`
    api/messages.ts     error code -> Hebrew message
    api/attempt.ts      idempotency keys for the calls that book or ask (CR-4)
    session.ts          the session's hint in localStorage (no tokens); useSession()
    csp.ts              the page Content-Security-Policy, built per request
    me.ts               useMe(): /api/me as loading | anonymous | error | ready; applies
                        the profile's theme; reloads on reloadMe() and on coming back
    me-reload.ts        reloadMe(): every useMe() reads /api/me again; the API client
                        calls it on a 403 that means the person's access changed
    theme.ts            theme ids, their theme-color, the cookie (server and client)
    use-theme.tsx       useTheme(), chooseTheme() (saves to the profile), applyTheme()
    flow.ts             pathFor(me): which screen a person belongs on; input rules
    privacy.ts          needsConsent() against /api/me's privacy_current, the policy's
                        block types
    invite.ts           the invite token, kept across the email round trip
    email-change.ts     emailLinkToken(): the token in an email-change or not-me link's
                        fragment
    admin.ts            admin helpers: adminBuilding(me), plan polygons and marks (move,
                        resize, unsaved drafts), wa.me links
    leave-guard.ts      useLeaveGuard(question): unsaved work warns on closing the tab, and
                        ManageShell's links ask first (CR-15)
    sw.ts               the service worker's URL; ?v=<build> names its caches (CR-11)
    paths.ts            appPath(): a server-sent link as a path in this app, or "/"
                        (CR-27); public/sw.js has a copy, tested with the same table
    radio-keys.ts       radioStep(): where an arrow, Home or End moves a radio group's
                        choice, right to left (CR-25)
    image.ts            prepareImage(): redraws a plan photo (EXIF off, max 2400px, <4MB)
    use-load.ts         useLoad(): load, reload, keep last data while reloading; refreshes
                        on coming back and every minute on home, "off" for forms (CR-7)
    stale.ts            loaders whose reload failed; the banner retries them all
    use-debounced.ts    useDebounced(): a value once it stops changing (search times)
    use-link.ts         useLink(parse): what a link's query asks (a notification's button),
                        a new object per link, then dropped from the address (CR-19).
                        Never read window.location during render
    countdown.ts        countdown(): a timer that can be held (a toast while pointed at,
                        focused or hidden, CR-22)
    use-now.ts          useNow(): the time, refreshed every 30 seconds and on coming back.
                        "Today" comes from it, never from when a form opened (CR-20)
    period.ts           the period fields' value (day chip, date, times) and their
                        defaults for search and the request form (CR-20)
    time.ts             times in Asia/Jerusalem through Intl: local date and time,
                        10-minute slots, day bounds, DST-safe conversions
    bookings.ts         booking phases, labels ("מחר, 19:00–23:00"), contact links
    calendar.ts         the .ics file of "הוספה ליומן": UTC times, no names
    owner.ts            loadOwnerData(): my spots' free time, rules and bookings;
                        cutParts(): what shortening free time withdraws; addedParts():
                        what a publish added, for its undo
    push.ts             Web Push on this phone: support check (iPhone needs the home-screen
                        app), enable from a tap, disable, sync on app start, drop on logout
    notifications.ts    the bell's unread count (useUnread), center time labels
    occupied.ts         report timeline texts; reading notification-button links
                        (?answer=, ?booking=&do=)
    requests.ts         building requests: titles, "אחת מתוך שתיים", ?do=offer, the
                        link from search to the form
    guests.ts           guest links: tokens kept per link, the share menu, message texts,
                        grouping bookings into one link, Waze and Maps links
    api/upload.ts       uploadPlan(): the plan image as the raw request body
    about.ts            the copyright, license and credits shown on /about
    audit.ts            the audit log's labels and detail lines, in Hebrew
    usage.ts            the system admin's meters against the free tiers; a stopped tick;
                        the largest tables
  strings/he.ts         EVERY Hebrew UI string
  strings/privacy.he.ts GENERATED by `npm run gen:privacy` from ../docs/privacy-policy.md.
                        Never edit by hand; a test fails when the two differ
  test/                 test helpers
  proxy.ts              a fresh CSP nonce on every page (Next.js puts it on its scripts)
e2e/                    Playwright: fixtures.ts (seed, open, loginAs, axe, phone layout),
                        env.ts, one spec per area, README.md
playwright.config.ts    two phones: Pixel 7 (Chromium) and iPhone 15 (WebKit); "abroad",
                        a Pixel 7 in New York, for the time-sensitive specs (CR-31)
vercel.json             the functions' region, fra1 (Frankfurt), the same as the API's and
                        the database's (design review DR-11)
public/
  sw.js                 the service worker (hand-written): offline shell, push, notification
                        tap and action buttons (same-origin paths only)
  icons/                generated PNG icons
scripts/                gen-api.mjs, gen-icons.mjs, gen-privacy.mjs, license-headers.mjs
```

CI is `.github/workflows/ci.yml`: lint, typecheck, tests, build, and `npm audit` on production dependencies. A second job, `e2e`, runs the Playwright tests against valet-api's `main` and PostgreSQL 17, and uploads the report when it fails. Dependabot (`.github/dependabot.yml`) opens weekly update pull requests. CI also checks out valet-api's `main` and fails when `src/lib/api/schema.d.ts` no longer matches the server, so merge an API change first, then run `npm run gen:api` here.

## Conventions

- **The browser talks only to `/api`.** `next.config.ts` rewrites `/api/*` to `API_ORIGIN`. No Supabase client in the browser.
- **CSP.** Pages allow only scripts with the request's nonce (`lib/csp.ts`). No inline `<script>`, no third-party scripts or origins. A new external origin (images, connections) needs a line in `lib/csp.ts` and its test.
- **Auth.** The tokens live in httpOnly cookies that script never sees (open issue 28): every call from `api` sends `X-Session: cookie`, so login, verify and refresh set the cookies instead of answering with tokens. `localStorage` keeps only a hint (`lib/session.ts`): the user id, when the access token expires, and whether the second factor is still needed. A password login that still needs the code is the one answer with tokens: the login page holds them in memory until the code (CR-5). A session stored before the cookies moves into them at its first refresh. Use `api` from `lib/api/client.ts` for every call; it refreshes early and after a 401. Wrap calls in `run()`, which never throws and always gives an error `code`. The e2e `loginAs` logs in the same way; `tokenFor` asks without the header, so it gets a token to send as `Authorization: Bearer`.
- **Routing by status.** Pages are client-guarded: `useMe()`, then `pathFor(me)`. The `(app)` layout lets in only active residents.
- **Strings.** Every Hebrew string goes in `src/strings/he.ts`. Keep them gender-neutral, and use the fixed terms: דייר, בעל החנייה, המזמין, אורח, "פיניתי". ESLint fails on Hebrew in a string or JSX text anywhere else in `src/` (tests excepted).
- **Themes (design 11.3).** Four: `toy` (the default), `ticket` ("כרטיס חניון"), `seventies` ("שנות ה-70") and `meter` ("מדחן"). The profile is the source of truth; the `theme` cookie lets the server render it on the first load, without a flash.
  - Use the Tailwind names (`bg-primary`, `bg-free`, `bg-urgent`, `bg-chip`, `bg-accent`, `text-muted-foreground`, `text-danger`, `border-ink`, `shadow-hard-md`, `rounded-card`...). Never hard-code colours in components. A new theme is a new `[data-theme]` block that sets every variable the toy block sets (`lib/theme.test.ts` checks it), plus its colour in `THEME_COLORS`. The same test checks that every theme's text colours reach 4.5:1 on their backgrounds.
  - Text colour follows the background. On the page it is `--page-ink` (white on the ticket's blue). Inside a filled box (`bg-surface`, `bg-accent`, `bg-chip`, `bg-primary`, `bg-free`, `bg-urgent`, `bg-secondary`) it is that fill's ink: the rules are in `globals.css`. So `text-foreground` and `text-muted-foreground` need no theme check.
  - Error text is `text-danger`, not `text-urgent`: the ticket's coral is too light for text.
  - `border-ink` is the theme's line: 3px in the toy theme, none in the others. Next to `border-2` it is a 2px ink line in every theme. Controls a person types in or taps (fields, chips, switches, white buttons) add `flat:border-2`; `flat:` means every theme without the toy's frames.
  - Small differences go in classes with the theme's variant (`toy:`, `ticket:`, `seventies:`, `meter:`). Tailwind emits custom variants in the order `globals.css` registers them, so `flat:` comes first and a theme's own variant beats it. A fill set through a variant (`meter:bg-secondary`, `has-checked:bg-free`) doesn't switch the text colour: add its `text-*-foreground` too. A theme's extra variables (such as the 70s stripe colours) go in a separate `:where([data-theme=...])` block, not in the main one. A different structure (home's active card, the tab bar) checks `useTheme()`. A preview of another theme is a box with its own `data-theme`.
  - Each theme's fonts come from `next/font/google` in `src/app/layout.tsx`: they are downloaded at build time and served from this app (no request to Google from the phone). Only toy's font is preloaded; the others load when a page uses them. A new font needs the user's OK first (it's a download).
- **RTL.** Use logical properties (`ps-`, `pe-`, `start-`, `end-`, `ms-`, `me-`). ESLint fails on `left-`, `right-`, `ml-`, `mr-`, `pl-`, `pr-`, `text-left` and `text-right` in class strings; `left-1/2` (centring) is allowed. Wrap emails, phones and codes in `<bdi>` or `dir="ltr"`.
- **Touch targets.** At least 48px (`min-h-12`, `size-12`). A badge drawn smaller (a spot on the plan) gets a larger hit area: `relative before:absolute before:-inset-2 before:content-['']` (CR-23). Axe's `target-size` checks only WCAG's 24px, so 48px is checked by eye.
- **Accessibility (WCAG 2.2 AA, checked by axe in `e2e/`).**
  - Never put `outline-none` on a control. The focus ring is the global `:focus-visible` rule in `globals.css`, and in Tailwind 4 `outline-none` also hides `focus-visible:outline-*`.
  - Sheets opened from state return the focus to the control that opened them (`SheetContent` does it). Keep that when adding a sheet.
  - Never put grey text (`text-muted-foreground`) on green (`bg-free`): it's below 4.5:1. Use the ink colour.
  - A control's accessible name must contain its visible text.
  - A new screen gets an e2e check with `expectAccessible` and `expectPhoneLayout`, and one `<h1>` (`expectHeadings`), with its tab title in a `layout.tsx` (CR-24).
  - One choice among several is a radio group: `ChipRadioGroup`, or `radioKeys()` for one drawn another way (the publish tabs). A `ChoiceChip` on its own is a toggle (`aria-pressed`), for picking several or one thing on and off (CR-25).
  - A live region speaks every change. Don't put `aria-live` on text that changes on every key; say only what matters (the message counter, CR-25).
- **Times.** Never format or parse times with `Date` methods or the browser's zone. Use `lib/time.ts`: everything is shown and picked in `Asia/Jerusalem`, and sent to the API as UTC ISO strings.
- **Effects.** The React Compiler lint rules are on. Don't call `setState` synchronously in an effect: derive the value, or set it in a `.then` callback.
- **Errors (CR-22).** A failed action that the person confirmed in a `ConfirmSheet` returns its message from `onConfirm`; the sheet stays open and shows it. A form shows its error in a `Notice`. A toast is for the rest: errors are announced at once and stay 8 seconds, news 4.
- **Retries (CR-4).** A call that books or sends a request (`POST /api/bookings`, `/api/requests`, `/offer`, `/requests/{id}/book`) sends an `Idempotency-Key`, from `createAttempts()` in `lib/api/attempt.ts`, made once per sheet or form. Key it on what makes the attempt (the period and the spots), so a retry after a lost answer repeats it and the server answers with the first result. After a `NETWORK` answer, keep what the retry needs to send the same attempt.
- **Offline (CR-29).** The API client fails at once while `navigator.onLine` is false, so `run()` answers `NETWORK` without waiting. What calls the server is off while offline: a submit `Button` by default, any other `Button` with `needsNetwork`, a `ConfirmSheet`'s confirm button, every `SwitchRow`, and chips that save at once (`needsNetwork`). The banner says why; the guest page says it in the spot card too.
- **No new UI packages.** Toasts are `components/ui/toast.tsx`, not Sonner. Theme switching is our own cookie (`lib/theme.ts`), not next-themes.
- **License (AGPL-3.0-or-later, with the attribution terms in `NOTICE`).**
  - Every source file starts with the license header, in its language's comment syntax: `//` for TS, TSX, JS and MJS, a `/* */` block for CSS. It goes above `"use client"` (a comment there is allowed). `src/lib/license-headers.test.ts` fails without it; `node scripts/license-headers.mjs` adds it. `gen:api` writes it into `schema.d.ts`.
  - `/about` must stay reachable from every interface: the (auth) screens, the guest page and the profile menu (AGPL 5(d)). Never remove or change the credits in `lib/about.ts`; a test compares them with `NOTICE`. Not on Home, which follows the mockup exactly.
  - A new package needs a license compatible with the AGPL: MIT, ISC, BSD, Apache-2.0, MPL-2.0, LGPL, GPL-3.0 or AGPL-3.0. Never GPL-2.0-only, proprietary or non-commercial.
- **Privacy policy (DR-16).** After editing `../docs/privacy-policy.md`, run `npm run gen:privacy`. A material change (what is stored, who sees it, for how long) also raises `PRIVACY_VERSION` in `../parking-api/app/privacy.py`, the only place it lives (open issue 29). Deploy this app's new text first, then the API: every member is then asked again, on `/consent`, and the API answers `403 CONSENT_REQUIRED` until they agree.
- **Icon.** `../docs/icons/oblique-low.svg` (task 0.7, chosen 2026-12-09). The PNGs in `public/icons/` and `src/app/` are generated from it and committed: rerun `npm run gen:icons` after the SVG changes. The maskable icon's background is the SVG's own, `#161616`.

## Before you commit

- Does the change alter what is stored, who sees it, or for how long? Then update design 6.1 and 6.6 and the privacy policy (`../docs/privacy-policy.md`, then `npm run gen:privacy`), or note it in `../PROGRESS.md` for the owner.
- Does it differ from `../docs/design.md`? Then update the design, or open an issue in `../docs/open-issues.md`.
- The repo is public: check the staged diff for secrets and personal details.
