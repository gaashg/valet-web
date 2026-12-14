// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { emailLinkToken } from "@/lib/email-change";

describe("emailLinkToken", () => {
  const token = "Ab3_-".repeat(8) + "xyz";

  it("reads the token from the fragment", () => {
    expect(emailLinkToken(`#${token}`)).toBe(token);
    expect(emailLinkToken(`#${encodeURIComponent(token)}%20`)).toBe(token);
  });

  it("refuses anything else", () => {
    expect(emailLinkToken("")).toBeNull();
    expect(emailLinkToken("#short")).toBeNull();
    expect(emailLinkToken(`#${token}/x`)).toBeNull();
    expect(emailLinkToken("#%E0%A4%A")).toBeNull();
    expect(emailLinkToken(`#${"a".repeat(101)}`)).toBeNull();
  });
});
