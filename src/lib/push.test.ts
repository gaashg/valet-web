// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { beforeEach, describe, expect, it, vi } from "vitest";

import { installBrowserStorage } from "@/test/storage";

import {
  base64UrlToBytes,
  disablePush,
  enablePush,
  isAppleMobile,
  pushSupport,
  subscribedFor,
  subscriptionBody,
  syncPush,
  type PushEnv,
} from "./push";

// The API calls, by path. run() is the real one's contract: it never throws.
const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@/lib/api/client", () => ({
  api: { POST: post },
  run: async (request: Promise<unknown>) => {
    await request;
    return { ok: true, data: {} };
  },
}));

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";

const env = (overrides: Partial<PushEnv>): PushEnv => ({
  userAgent: ANDROID,
  maxTouchPoints: 5,
  standalone: false,
  hasServiceWorker: true,
  hasPushManager: true,
  hasNotification: true,
  permission: "default",
  ...overrides,
});

describe("pushSupport", () => {
  it("lets Android turn push on from the browser", () => {
    expect(pushSupport(env({}))).toBe("off");
  });

  it("asks iPhone and iPad users to add the app to the home screen first", () => {
    const safari = { hasPushManager: false, hasNotification: false };
    expect(pushSupport(env({ userAgent: IPHONE, ...safari }))).toBe("install-first");
    expect(pushSupport(env({ userAgent: IPAD, ...safari }))).toBe("install-first");
    expect(pushSupport(env({ userAgent: IPHONE, standalone: true }))).toBe("off");
  });

  it("tells a Mac from an iPad by touch", () => {
    expect(isAppleMobile(IPAD, 0)).toBe(false);
    expect(isAppleMobile(IPAD, 5)).toBe(true);
  });

  it("knows when push can't work", () => {
    expect(pushSupport(env({ userAgent: IPHONE, standalone: true, hasPushManager: false }))).toBe("unsupported");
    expect(pushSupport(env({ permission: "denied" }))).toBe("denied");
  });
});

describe("base64UrlToBytes", () => {
  it("decodes unpadded base64url", () => {
    expect(Array.from(base64UrlToBytes("-_8"))).toEqual([0xfb, 0xff]);
    expect(base64UrlToBytes("B".padEnd(87, "A"))).toHaveLength(65);
  });
});

describe("subscriptionBody", () => {
  it("takes the endpoint and both keys", () => {
    const json = { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "p", auth: "a" } };
    expect(subscriptionBody(json)).toEqual(json);
    expect(subscriptionBody({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "p" } })).toBeNull();
    expect(subscriptionBody({})).toBeNull();
  });
});

// --- whose subscription (CR-6) ---------------------------------------------------

const VAPID = "BAAAAA"; // any base64url key: only compared with itself here
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";

function fakeSubscription(key = base64UrlToBytes(VAPID)) {
  return {
    endpoint: ENDPOINT,
    options: { applicationServerKey: key.buffer },
    toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: "p", auth: "a" } }),
    unsubscribe: vi.fn(async () => true),
  };
}

/** A browser with push, permission granted, and `subscription` on its service worker. */
function pushBrowser(subscription: ReturnType<typeof fakeSubscription> | null) {
  const { localStorage, sessionStorage } = installBrowserStorage();
  const state = { subscription };
  const pushManager = {
    getSubscription: async () => state.subscription,
    subscribe: vi.fn(async () => (state.subscription = fakeSubscription())),
  };
  const Notification = { permission: "granted", requestPermission: async () => "granted" };
  vi.stubGlobal("Notification", Notification);
  vi.stubGlobal("window", { localStorage, sessionStorage, Notification, PushManager: class {} });
  vi.stubGlobal("navigator", { serviceWorker: { getRegistration: async () => ({ pushManager }) } });
  return { pushManager, state };
}

const posted = () => post.mock.calls.map(([path]) => path as string);

describe("syncPush", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    post.mockReset();
  });

  it("re-sends the subscription of the person it was made for", async () => {
    const subscription = fakeSubscription();
    pushBrowser(subscription);
    localStorage.setItem("valet.pushOwner", "dana");
    await syncPush("dana");
    expect(posted()).toEqual(["/api/profile/push"]);
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
    expect(await subscribedFor("dana")).toBe(true);
  });

  it("drops another person's subscription, and doesn't send it for this one", async () => {
    const subscription = fakeSubscription();
    pushBrowser(subscription);
    localStorage.setItem("valet.pushOwner", "dana");
    expect(await subscribedFor("noa")).toBe(false);
    await syncPush("noa");
    expect(posted()).toEqual([]);
    expect(subscription.unsubscribe).toHaveBeenCalled();
    expect(localStorage.getItem("valet.pushOwner")).toBeNull();
  });

  it("drops a subscription it can't place", async () => {
    const subscription = fakeSubscription();
    pushBrowser(subscription);
    await syncPush("noa");
    expect(posted()).toEqual([]);
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it("does nothing without a subscription", async () => {
    pushBrowser(null);
    await syncPush("noa");
    expect(posted()).toEqual([]);
  });
});

describe("enablePush and disablePush", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    post.mockReset();
  });

  it("subscribes anew over another person's subscription, and keeps the new owner", async () => {
    const old = fakeSubscription();
    const { pushManager } = pushBrowser(old);
    localStorage.setItem("valet.pushOwner", "dana");
    const answer = await enablePush(VAPID, "noa");
    expect(answer.ok).toBe(true);
    expect(old.unsubscribe).toHaveBeenCalled();
    expect(pushManager.subscribe).toHaveBeenCalled();
    expect(posted()).toEqual(["/api/profile/push"]);
    expect(localStorage.getItem("valet.pushOwner")).toBe("noa");
  });

  it("keeps the person's own subscription", async () => {
    const own = fakeSubscription();
    const { pushManager } = pushBrowser(own);
    localStorage.setItem("valet.pushOwner", "noa");
    await enablePush(VAPID, "noa");
    expect(own.unsubscribe).not.toHaveBeenCalled();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });

  it("forgets the owner when push is turned off", async () => {
    const own = fakeSubscription();
    pushBrowser(own);
    localStorage.setItem("valet.pushOwner", "noa");
    await disablePush();
    expect(posted()).toEqual(["/api/profile/push/remove"]);
    expect(own.unsubscribe).toHaveBeenCalled();
    expect(localStorage.getItem("valet.pushOwner")).toBeNull();
  });
});
