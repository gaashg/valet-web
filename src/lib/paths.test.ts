// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import { describe, expect, it } from "vitest";

import { appPath } from "./paths";

const ORIGIN = "https://app.example";

/** sw.js's own appPath, run in a sandbox whose `self` is a worker on ORIGIN. */
function workerAppPath(): (value: unknown) => string {
  const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  const found = /^function appPath\(value\) \{\n[\s\S]*?\n\}\n/m.exec(source);
  if (!found) throw new Error("appPath not found in public/sw.js");
  return runInNewContext(`${found[0]}\nappPath`, { self: { location: { origin: ORIGIN } }, URL });
}

const CASES: [unknown, string][] = [
  ["/history", "/history"],
  ["/requests/abc?do=offer#top", "/requests/abc?do=offer#top"],
  ["//evil.example", "/"],
  ["/\\evil.example", "/"],
  ["/\\/evil.example", "/"],
  ["https://evil.example", "/"],
  ["//[", "/"],
  [`${ORIGIN}/history`, "/"],
  ["javascript:alert(1)", "/"],
  ["history", "/"],
  ["", "/"],
  [null, "/"],
  [42, "/"],
];

describe.each([
  ["lib/paths.ts", (value: unknown) => appPath(value, ORIGIN)],
  ["lib/paths.ts, any origin", (value: unknown) => appPath(value)],
  ["public/sw.js", workerAppPath()],
])("appPath in %s", (_, path) => {
  it.each(CASES)("%j gives %j", (value, expected) => {
    expect(path(value)).toBe(expected);
  });
});
