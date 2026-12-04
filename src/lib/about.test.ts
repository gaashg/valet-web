// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { API_CREDIT, serverSourceUrl, WEB_CREDIT } from "@/lib/about";

describe("about", () => {
  it("shows the exact credit that NOTICE requires", () => {
    const notice = readFileSync(new URL("../../NOTICE", import.meta.url), "utf8");
    expect(notice).toContain(`    ${WEB_CREDIT.attribution}\n`);
    expect(notice).toContain(`    Original repository: ${WEB_CREDIT.repository}\n`);
  });

  it("links to the server's source as the server gives it, or to the original", () => {
    const about = {
      name: "valet-api",
      version: "0.1.0",
      license: "AGPL-3.0-or-later",
      source_url: "https://example.org/fork-api",
      attribution: API_CREDIT.attribution,
      original_repository: API_CREDIT.repository,
    };
    expect(serverSourceUrl({ ok: true, data: about })).toBe("https://example.org/fork-api");
    expect(serverSourceUrl({ ok: true, data: { ...about, source_url: "" } })).toBe(API_CREDIT.repository);
    expect(serverSourceUrl({ ok: false, status: 0, code: "NETWORK" })).toBe(API_CREDIT.repository);
    expect(serverSourceUrl(null)).toBe(API_CREDIT.repository);
  });
});
