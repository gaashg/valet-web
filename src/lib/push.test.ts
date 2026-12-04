// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { base64UrlToBytes, isAppleMobile, pushSupport, subscriptionBody, type PushEnv } from "./push";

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
