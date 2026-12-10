// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { needsSecondFactor, parseSession, secondsLeft, subjectOf, type Session } from "@/lib/session";

function jwt(payload: object): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256" })}.${encode(payload)}.sig`;
}

const SESSION: Session = {
  user_id: "user-1",
  expires_at: 1_000,
  aal: "aal2",
  mfa_factor_id: "f1",
};

describe("parseSession", () => {
  it("reads a stored session", () => {
    expect(parseSession(JSON.stringify(SESSION))).toEqual(SESSION);
  });

  it("defaults to aal1 and no factor", () => {
    const stored = JSON.stringify({ user_id: "user-1", expires_at: 1, aal: "x" });
    expect(parseSession(stored)).toMatchObject({ aal: "aal1", mfa_factor_id: null });
  });

  it("reads one kept before the cookies, and leaves its tokens out", () => {
    const stored = { access_token: jwt({ sub: "user-1" }), refresh_token: "r", expires_at: 1_000, aal: "aal2", mfa_factor_id: "f1" };
    expect(parseSession(JSON.stringify(stored))).toEqual(SESSION);
  });

  it.each([
    null,
    "",
    "{",
    "null",
    JSON.stringify({ user_id: "user-1" }),
    JSON.stringify({ ...SESSION, expires_at: "1" }),
    JSON.stringify({ expires_at: 1, access_token: "not-a-jwt" }),
  ])(
    "rejects %s",
    (raw) => {
      expect(parseSession(raw)).toBeNull();
    },
  );
});

describe("secondsLeft", () => {
  it("counts down to expires_at", () => {
    expect(secondsLeft(SESSION, 940_000)).toBe(60);
    expect(secondsLeft(SESSION, 1_001_000)).toBe(-1);
  });
});

describe("subjectOf", () => {
  it("reads sub from the token", () => {
    expect(subjectOf(jwt({ sub: "user-1", name: "דנה" }))).toBe("user-1");
  });

  it("gives an empty string for a token it cannot read", () => {
    expect(subjectOf("not-a-jwt")).toBe("");
    expect(subjectOf(jwt({ sub: 5 }))).toBe("");
    expect(subjectOf(undefined)).toBe("");
  });
});

describe("needsSecondFactor", () => {
  it("holds a one-factor session of someone with a factor", () => {
    expect(needsSecondFactor({ ...SESSION, aal: "aal1", mfa_factor_id: "f1" })).toBe(true);
  });

  it("lets the rest through", () => {
    expect(needsSecondFactor({ ...SESSION, aal: "aal2", mfa_factor_id: "f1" })).toBe(false);
    expect(needsSecondFactor({ ...SESSION, aal: "aal1", mfa_factor_id: null })).toBe(false);
    expect(needsSecondFactor(null)).toBe(false);
    expect(needsSecondFactor(undefined)).toBe(false);
  });
});
