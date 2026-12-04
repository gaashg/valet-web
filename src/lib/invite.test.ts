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
  it("reads the fragment", () => {
    expect(tokenFromHash("#abc-123")).toBe("abc-123");
    expect(tokenFromHash("#a%2Bb")).toBe("a+b");
  });

  it("gives null when there is no token", () => {
    expect(tokenFromHash("")).toBeNull();
    expect(tokenFromHash("#")).toBeNull();
    expect(tokenFromHash("#  ")).toBeNull();
  });
});
