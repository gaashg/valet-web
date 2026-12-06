// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { afterEach, describe, expect, it, vi } from "vitest";

import { createAttempts, randomKey } from "./attempt";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("createAttempts", () => {
  it("keeps the key for a retry of the same body, and makes a new one when it changes", () => {
    let n = 0;
    const keyFor = createAttempts(() => `k${++n}`);
    expect(keyFor({ start: "a", spots: ["1"] })).toBe("k1");
    expect(keyFor({ start: "a", spots: ["1"] })).toBe("k1");
    expect(keyFor({ start: "a", spots: ["2"] })).toBe("k2");
    expect(keyFor({ start: "a", spots: ["1"] })).toBe("k3"); // back again: a new attempt
  });

  it("gives each sheet its own keys", () => {
    expect(createAttempts()({ a: 1 })).not.toBe(createAttempts()({ a: 1 }));
  });
});

describe("randomKey", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is a UUID the server accepts", () => {
    expect(randomKey()).toMatch(UUID);
  });

  it("is built by hand where randomUUID() is missing (plain http)", () => {
    const real = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: (b: Uint8Array) => real.getRandomValues(b) });
    const keys = new Set(Array.from({ length: 50 }, randomKey));
    expect(keys.size).toBe(50);
    for (const key of keys) expect(key).toMatch(UUID);
  });
});
