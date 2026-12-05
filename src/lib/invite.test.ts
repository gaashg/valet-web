// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { beforeEach, describe, expect, it, vi } from "vitest";

import { clearInviteToken, getInviteToken, saveInviteToken, tokenFromHash } from "@/lib/invite";
import { installBrowserStorage } from "@/test/storage";

const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.unstubAllGlobals();
  installBrowserStorage();
});

describe("invite token", () => {
  it("is kept for a week, then dropped", () => {
    saveInviteToken("tok", 1_000);
    expect(getInviteToken(1_000 + 7 * DAY)).toBe("tok");
    expect(getInviteToken(1_000 + 7 * DAY + 1)).toBeNull();
    expect(localStorage.getItem("valet.invite")).toBeNull();
  });

  it("can be cleared", () => {
    saveInviteToken("tok");
    clearInviteToken();
    expect(getInviteToken()).toBeNull();
  });

  it("ignores broken storage", () => {
    localStorage.setItem("valet.invite", "nope");
    expect(getInviteToken()).toBeNull();
    localStorage.setItem("valet.invite", JSON.stringify({ token: "tok" }));
    expect(getInviteToken()).toBeNull();
  });
});

describe("tokenFromHash", () => {
  const TOKEN = "AbC-123_xyz0123456789q"; // 22 characters, as secrets.token_urlsafe(16) makes

  it("reads the fragment", () => {
    expect(tokenFromHash(`#${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromHash(`#%41${TOKEN.slice(1)}`)).toBe(`A${TOKEN.slice(1)}`);
    expect(tokenFromHash(`#${TOKEN} `)).toBe(TOKEN);
  });

  it("gives null when there is no token", () => {
    expect(tokenFromHash("")).toBeNull();
    expect(tokenFromHash("#")).toBeNull();
    expect(tokenFromHash("#  ")).toBeNull();
  });

  // CR-28: a link cut short by a mail app must give "missing", not an exception.
  it("gives null for a broken or cut link", () => {
    expect(tokenFromHash("#abc%E0%A4")).toBeNull();
    expect(tokenFromHash(`#${TOKEN.slice(0, 15)}`)).toBeNull();
    expect(tokenFromHash(`#${TOKEN}a`)).toBeNull();
    expect(tokenFromHash("#a+b/c=d+e+f+g+h+i+j+kl")).toBeNull();
  });
});
