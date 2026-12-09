// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// @ts-expect-error: a plain .mjs script, without types.
import { parsePolicy } from "../../scripts/gen-privacy.mjs";
import { PRIVACY_POLICY } from "@/strings/privacy.he";

import { boldRuns, needsConsent } from "./privacy";

describe("boldRuns", () => {
  it("splits a line into plain and bold parts", () => {
    expect(boldRuns("**אחרי הזמנה:** המזמין רואה")).toEqual([
      { text: "אחרי הזמנה:", bold: true },
      { text: " המזמין רואה", bold: false },
    ]);
  });

  it("keeps an unclosed mark as text", () => {
    expect(boldRuns("a **b")).toEqual([
      { text: "a ", bold: false },
      { text: "**b", bold: false },
    ]);
  });
});

describe("needsConsent", () => {
  it("asks whoever never agreed, or agreed to an older version", () => {
    expect(needsConsent(null, 1)).toBe(true);
    expect(needsConsent(undefined, 1)).toBe(true);
    expect(needsConsent(1, 2)).toBe(true);
    expect(needsConsent(2, 2)).toBe(false);
    expect(needsConsent(3, 2)).toBe(false);
  });
});

describe("parsePolicy", () => {
  it("reads headings, labels, lists one level deep, tables and notes", () => {
    const policy = parsePolicy(
      [
        "<!-- a comment -->",
        "# Title",
        "> **Draft.** note",
        "",
        "## 1. One",
        "**Label**",
        "",
        "- a",
        "  - a1",
        "- b",
        "",
        "| x | y |",
        "| --- | --- |",
        "| 1 | 2 |",
        "",
        "Text.",
      ].join("\n"),
    );
    expect(policy).toEqual({
      title: "Title",
      blocks: [{ kind: "note", text: "**Draft.** note" }],
      sections: [
        {
          title: "1. One",
          blocks: [
            { kind: "label", text: "Label" },
            {
              kind: "list",
              items: [
                { text: "a", sub: ["a1"] },
                { text: "b", sub: [] },
              ],
            },
            { kind: "table", head: ["x", "y"], rows: [["1", "2"]] },
            { kind: "p", text: "Text." },
          ],
        },
      ],
    });
  });

  // The docs folder is outside the repo, so CI has no copy to compare with.
  const source = fileURLToPath(new URL("../../../docs/privacy-policy.md", import.meta.url));
  it.skipIf(!existsSync(source))("is what the docs have: run npm run gen:privacy after a change", () => {
    expect(parsePolicy(readFileSync(source, "utf8"))).toEqual(PRIVACY_POLICY);
  });
});
