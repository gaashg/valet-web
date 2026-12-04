import { describe, expect, it } from "vitest";

import { NETWORK_ERROR } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { he } from "@/strings/he";

describe("messageFor", () => {
  it("gives the screen text for codes the server sends", () => {
    expect(messageFor("SPOT_NUMBER_TAKEN")).toBe(he.errors.SPOT_NUMBER_TAKEN);
    expect(messageFor("SETTING_LOCKED")).toBe(he.errors.SETTING_LOCKED);
    expect(messageFor(NETWORK_ERROR)).toBe(he.common.network);
  });

  it("falls back to the generic message, also for inherited names", () => {
    expect(messageFor("SOMETHING_NEW")).toBe(he.common.genericError);
    expect(messageFor("toString")).toBe(he.common.genericError);
  });
});
