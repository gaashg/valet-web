// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// Service worker: keeps the app shell for offline use (design 11.5).
// Rules:
// - /api is never cached. Personal data stays out of the cache.
// - Hashed build files (/_next/static) are cache-first.
// - Pages are network-first, with the last copy or /offline as the fallback. Only the
//   shell's fixed paths are stored; a request or a report needs live data anyway.
// - The caches carry the build (?v= on the worker's URL, from lib/sw.ts), so a deploy
//   installs the worker again and drops the previous build's files. A cap on build
//   files is a second guard (CR-11).
// - Push (design 10): show the notification, and tell open windows to refresh the bell.
//   A tap opens the path it carries, inside this app only. A tap on an action button
//   (Android shows them) opens that action's own path.
const BUILD = buildId();
const STATIC = `valet-static-${BUILD}`;
const PAGES = `valet-pages-${BUILD}`;
const MAX_STATIC = 200;
const PRECACHE_STATIC = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];
const SHELL = ["/", "/search", "/my-spot", "/history", "/settings", "/requests", "/notifications", "/offline"];

function buildId() {
  const value = new URL(self.location.href).searchParams.get("v") ?? "";
  return /^[A-Za-z0-9]{1,40}$/.test(value) ? value : "dev";
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(STATIC).then((cache) => cache.addAll(PRECACHE_STATIC)),
      caches.open(PAGES).then((cache) => cache.add("/offline")),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== STATIC && key !== PAGES).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(event, request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(event, request, url));
  }
});

async function cacheFirst(event, request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    // waitUntil keeps the worker alive until the copy is stored.
    event.waitUntil(store(STATIC, request, response.clone()).then(() => trimStatic()));
  }
  return response;
}

async function networkFirstPage(event, request, url) {
  try {
    const response = await fetch(request);
    // Store pages by path only: query strings can carry one-time tokens.
    if (response.ok && !url.search && SHELL.includes(url.pathname)) {
      event.waitUntil(store(PAGES, url.pathname, response.clone()));
    }
    return response;
  } catch {
    return (await caches.match(url.pathname)) ?? (await caches.match("/offline")) ?? Response.error();
  }
}

async function store(cacheName, key, response) {
  const cache = await caches.open(cacheName);
  await cache.put(key, response);
}

/** Drops the oldest build files past MAX_STATIC. Keys come back in the order they were stored. */
async function trimStatic() {
  const cache = await caches.open(STATIC);
  const keys = (await cache.keys()).filter((key) => !PRECACHE_STATIC.includes(new URL(key.url).pathname));
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_STATIC)).map((key) => cache.delete(key)));
}

// --- push -------------------------------------------------------------------------

// The server sends {title, body, url, tag, silent, actions, urls}. Lock-screen safe: no
// names or phones. actions are [{action, title}]; urls maps each action to its path.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Not JSON: show the app's name only.
  }
  const options = {
    body: typeof data.body === "string" ? data.body : "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    lang: "he",
    dir: "rtl",
    silent: data.silent === true,
    data: { url: appPath(data.url), urls: actionPaths(data.urls) },
  };
  if (typeof data.tag === "string") options.tag = data.tag;
  if (Array.isArray(data.actions)) {
    options.actions = data.actions
      .filter((a) => a && typeof a.action === "string" && typeof a.title === "string")
      .filter((a) => a.action in options.data.urls)
      .map((a) => ({ action: a.action, title: a.title }));
  }
  const title = typeof data.title === "string" && data.title ? data.title : "שכנייה";
  event.waitUntil(Promise.all([self.registration.showNotification(title, options), tellWindows()]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const chosen = event.action && data.urls ? data.urls[event.action] : undefined;
  event.waitUntil(openApp(appPath(chosen ?? data.url)));
});

/**
 * Only a path inside this app; anything else opens the home screen. The same as
 * src/lib/paths.ts (a worker can't import it); paths.test.ts checks both.
 */
function appPath(value) {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  // The URL parser reads "//x" and "/\x" as another site: keep same-origin paths only.
  let url;
  try {
    url = new URL(value, self.location.origin);
  } catch {
    return "/";
  }
  return url.origin === self.location.origin ? url.pathname + url.search + url.hash : "/";
}

/** {action: path}, each path checked like the main one. */
function actionPaths(value) {
  const paths = {};
  if (value && typeof value === "object") {
    for (const [key, path] of Object.entries(value)) paths[key] = appPath(path);
  }
  return paths;
}

async function tellWindows() {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) client.postMessage({ type: "push" });
}

async function openApp(path) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) {
    if (new URL(client.url).origin !== self.location.origin) continue;
    await client.focus();
    // navigate() works only for windows this worker controls; the app handles the rest.
    const moved = await client.navigate(path).catch(() => null);
    if (!moved) client.postMessage({ type: "open", url: path });
    return;
  }
  await self.clients.openWindow(path);
}
