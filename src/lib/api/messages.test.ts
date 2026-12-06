// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { NETWORK_ERROR } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { he } from "@/strings/he";

describe("messageFor", () => {
  it("gives the screen text for codes the server sends", () => {
    expect(messageFor("SPOT_NUMBER_TAKEN")).toBe(he.errors.SPOT_NUMBER_TAKEN);
    expect(messageFor("SETTING_LOCKED")).toBe(he.errors.SETTING_LOCKED);
    // While the database is behind the server (design review DR-9).
    expect(messageFor("MAINTENANCE")).toBe("המערכת בעדכון. אפשר לנסות שוב בעוד כמה דקות.");
    expect(messageFor(NETWORK_ERROR)).toBe(he.common.network);
  });

  it("falls back to the generic message, also for inherited names", () => {
    expect(messageFor("SOMETHING_NEW")).toBe(he.common.genericError);
    expect(messageFor("toString")).toBe(he.common.genericError);
  });
});
