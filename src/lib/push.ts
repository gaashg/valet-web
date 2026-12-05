// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// Web Push on this device (design 10.4).
// - Android: one tap on "להפעיל התראות", then the browser's permission prompt.
// - iPhone and iPad: only the home-screen app gets push (iOS 16.4+). In Safari,
//   show the 3-step guide instead.
// The permission prompt opens only from a tap: call enablePush() straight from
// the click handler, with nothing awaited before it.

import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { SW_OPTIONS, SW_URL } from "@/lib/sw";

/** What this device can do. "on" is known only after checking the subscription. */
export type PushSupport = "unsupported" | "install-first" | "denied" | "off";

export type PushEnv = {
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  permission: NotificationPermission | null;
};

/** iPhone, iPod or iPad. iPadOS reports itself as a Mac, so touch tells them apart. */
export function isAppleMobile(userAgent: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function pushSupport(env: PushEnv): PushSupport {
  // Before the feature checks: Safari on iOS hides PushManager outside the home-screen app.
  if (isAppleMobile(env.userAgent, env.maxTouchPoints) && !env.standalone) return "install-first";
  if (!env.hasServiceWorker || !env.hasPushManager || !env.hasNotification) return "unsupported";
  if (env.permission === "denied") return "denied";
  return "off";
}

export function readPushEnv(): PushEnv {
  const hasNotification = "Notification" in window;
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone:
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    hasServiceWorker: "serviceWorker" in navigator,
    hasPushManager: "PushManager" in window,
    hasNotification,
    permission: hasNotification ? Notification.permission : null,
  };
}

/** The server's public key, from base64url, as PushManager.subscribe() takes it. */
export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

type SubscriptionBody = Schemas["PushSubscriptionIn"];

/** The body for POST /api/profile/push, from PushSubscription.toJSON(). */
export function subscriptionBody(json: PushSubscriptionJSON): SubscriptionBody | null {
  const { endpoint, keys } = json;
  if (!endpoint || !keys?.p256dh || !keys.auth) return null;
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

function sameKey(current: ArrayBuffer | null, wanted: Uint8Array): boolean {
  if (!current) return false;
  const bytes = new Uint8Array(current);
  return bytes.length === wanted.length && bytes.every((b, i) => b === wanted[i]);
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  await navigator.serviceWorker.register(SW_URL, SW_OPTIONS);
  return navigator.serviceWorker.ready;
}

/** This device's subscription, if it has one. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  try {
    const found = await navigator.serviceWorker.getRegistration("/");
    return (await found?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

// The account this device's subscription was made for (CR-6). A session can end
// without "התנתקות" (a revoked refresh token), and the next person to log in must
// not inherit the subscription, and with it the last person's notifications.
const OWNER_KEY = "valet.pushOwner";

function pushOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

function setPushOwner(userId: string | null): void {
  try {
    if (userId) localStorage.setItem(OWNER_KEY, userId);
    else localStorage.removeItem(OWNER_KEY);
  } catch {
    // Blocked storage: no session either, so nobody is logged in here.
  }
}

/**
 * Unsubscribe here, without telling the server: the push service then answers
 * "gone", and the server drops the device from that account on its next send.
 */
export async function unsubscribeHere(subscription?: PushSubscription | null): Promise<void> {
  const found = subscription === undefined ? await currentSubscription() : subscription;
  await found?.unsubscribe().catch(() => false);
  setPushOwner(null);
}

/** Whether this device gets push for `userId`: subscribed, and for them. */
export async function subscribedFor(userId: string): Promise<boolean> {
  return (await currentSubscription()) !== null && pushOwner() === userId;
}

type Settings = Schemas["NotificationSettingsOut"];
export type EnableResult = ApiResult<Settings> | { ok: false; status: 0; code: "DENIED" | "PUSH_FAILED" };

/** Ask for permission, subscribe this device for `userId` and tell the server. */
export async function enablePush(vapidKey: string, userId: string): Promise<EnableResult> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, status: 0, code: "DENIED" };
  let body: SubscriptionBody | null;
  try {
    const key = base64UrlToBytes(vapidKey);
    const found = await registration();
    let subscription = await found.pushManager.getSubscription();
    // A subscription made for another server key, or for another account, can't be used: start over.
    if (subscription && (!sameKey(subscription.options.applicationServerKey, key) || pushOwner() !== userId)) {
      await subscription.unsubscribe();
      subscription = null;
    }
    subscription ??= await found.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    body = subscriptionBody(subscription.toJSON());
  } catch {
    body = null;
  }
  if (!body) return { ok: false, status: 0, code: "PUSH_FAILED" };
  const answer = await run(api.POST("/api/profile/push", { body }));
  if (answer.ok) setPushOwner(userId);
  return answer;
}

/**
 * Stop push on this device: tell the server, then unsubscribe here. The local
 * unsubscribe happens even when the server can't be reached: the push service
 * then answers "gone", and the server drops the device on its next send.
 */
export async function disablePush(): Promise<ApiResult<Settings> | null> {
  const subscription = await currentSubscription();
  if (!subscription) return null;
  const answer = await run(api.POST("/api/profile/push/remove", { body: { endpoint: subscription.endpoint } }));
  await unsubscribeHere(subscription);
  return answer;
}

/**
 * Once per app start: re-send this device's subscription, in case the server
 * dropped it or the browser renewed it. Only with permission already granted,
 * and only for the account it was made for. Anyone else's, or one this browser
 * can't place, is unsubscribed: the person turns push on again with a tap (CR-6).
 */
export async function syncPush(userId: string): Promise<void> {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const subscription = await currentSubscription();
  if (!subscription) return;
  if (pushOwner() !== userId) {
    await unsubscribeHere(subscription);
    return;
  }
  const body = subscriptionBody(subscription.toJSON());
  if (body) await run(api.POST("/api/profile/push", { body }));
}
