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
// - Pages are network-first, with the last copy or /offline as the fallback.
// - Push (design 10): show the notification, and tell open windows to refresh the bell.
//   A tap opens the path it carries, inside this app only. A tap on an action button
//   (Android shows them) opens that action's own path.
// Bump VERSION when this file's logic changes.
const VERSION = "v3";
const CACHE = `valet-shell-${VERSION}`;
const PRECACHE = ["/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request, url));
  }
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirstPage(request, url) {
  try {
    const response = await fetch(request);
    // Store pages by path only: query strings can carry one-time tokens.
    if (response.ok && !url.search) {
      const cache = await caches.open(CACHE);
      cache.put(url.pathname, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(url.pathname)) ?? (await caches.match("/offline")) ?? Response.error();
  }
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

/** Only a path inside this app; anything else opens the home screen. */
function appPath(value) {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  // The URL parser reads "//x" and "/\x" as another site: keep same-origin paths only.
  const url = new URL(value, self.location.origin);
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
