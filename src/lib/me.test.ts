// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { beforeEach, describe, expect, it, vi } from "vitest";

import { getSession, setSession } from "@/lib/session";
import { installBrowserStorage } from "@/test/storage";

import { logoutEverywhere } from "./me";

// The API's answer, set per test. run() is the real one's contract: it never throws.
const { post, answer, unsubscribeHere } = vi.hoisted(() => ({
  post: vi.fn(),
  answer: { current: {} as unknown },
  unsubscribeHere: vi.fn(async () => {}),
}));
vi.mock("@/lib/api/client", () => ({
  api: { POST: post },
  run: async (request: Promise<unknown>) => {
    await request;
    return answer.current;
  },
}));
vi.mock("@/lib/push", () => ({ disablePush: vi.fn(), unsubscribeHere }));

const LINKS = JSON.stringify({ p1: { token: "t", expires: "2099-01-01T00:00:00Z" } });

beforeEach(() => {
  installBrowserStorage();
  post.mockReset();
  unsubscribeHere.mockClear();
  setSession({ access_token: "a", refresh_token: "r", expires_at: 2_000_000_000, aal: "aal1", mfa_factor_id: null });
  localStorage.setItem("valet.guestLinks", LINKS);
});

// CR-9: logging out of every device, for a lost phone.
describe("logoutEverywhere", () => {
  it("asks the server to end every session, then forgets this one", async () => {
    answer.current = { ok: true, data: undefined };
    await expect(logoutEverywhere()).resolves.toMatchObject({ ok: true });
    expect(post).toHaveBeenCalledWith("/api/auth/logout", { body: { scope: "global" } });
    expect(unsubscribeHere).toHaveBeenCalled();
    expect(getSession()).toBeNull();
    expect(localStorage.getItem("valet.guestLinks")).toBeNull();
  });

  it("keeps everything when the server couldn't do it, so it doesn't look done", async () => {
    answer.current = { ok: false, status: 503, code: "SERVICE_UNAVAILABLE" };
    await expect(logoutEverywhere()).resolves.toMatchObject({ ok: false, code: "SERVICE_UNAVAILABLE" });
    expect(unsubscribeHere).not.toHaveBeenCalled();
    expect(getSession()?.access_token).toBe("a");
    expect(localStorage.getItem("valet.guestLinks")).toBe(LINKS);
  });
});
