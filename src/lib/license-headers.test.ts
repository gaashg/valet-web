// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const script = fileURLToPath(new URL("../../scripts/license-headers.mjs", import.meta.url));

describe("license headers", () => {
  it("every source file starts with the license header", () => {
    const run = spawnSync(process.execPath, [script, "--check"], { encoding: "utf8" });
    // The files listed need it: run `node scripts/license-headers.mjs`.
    expect(run.stdout).toBe("");
    expect(run.status).toBe(0);
  });
});
