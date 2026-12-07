// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// Generates src/strings/privacy.he.ts from ../docs/privacy-policy.md, so the policy
// the app shows (/privacy) is the one in the docs. Run: npm run gen:privacy
// The output is committed. After a material change, also raise PRIVACY_VERSION in
// src/lib/privacy.ts: every resident is asked to agree again (design review DR-16).
//
// It reads the subset the policy uses: "#" and "##" headings, a line that is all bold
// (a label), "-" lists one level deep, "|" tables, "> " notes and plain paragraphs.
// "**bold**" inside a line stays as is, and the page renders it.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { header as licenseHeader } from "./license-headers.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = path.resolve(root, "..", "docs", "privacy-policy.md");
const target = path.join(root, "src", "strings", "privacy.he.ts");

export function parsePolicy(markdown) {
  const text = markdown.replace(/<!--[\s\S]*?-->/g, "").replace(/<\/?div[^>]*>/g, "");
  const policy = { title: "", blocks: [], sections: [] };
  let blocks = policy.blocks;
  let list = null;
  let table = null;
  const close = () => {
    list = null;
    table = null;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      close();
      continue;
    }
    let match;
    if ((match = /^# (.+)$/.exec(line))) {
      close();
      policy.title = match[1].trim();
    } else if ((match = /^## (.+)$/.exec(line))) {
      close();
      const section = { title: match[1].trim(), blocks: [] };
      policy.sections.push(section);
      blocks = section.blocks;
    } else if ((match = /^> ?(.*)$/.exec(line))) {
      close();
      blocks.push({ kind: "note", text: match[1].trim() });
    } else if ((match = /^( *)- (.+)$/.exec(line))) {
      table = null;
      if (!list) {
        list = { kind: "list", items: [] };
        blocks.push(list);
      }
      if (match[1].length >= 2 && list.items.length > 0) {
        list.items.at(-1).sub.push(match[2].trim());
      } else {
        list.items.push({ text: match[2].trim(), sub: [] });
      }
    } else if (line.startsWith("|")) {
      list = null;
      const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
      if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
      if (!table) {
        table = { kind: "table", head: cells, rows: [] };
        blocks.push(table);
      } else {
        table.rows.push(cells);
      }
    } else if ((match = /^\*\*([^*]+)\*\*$/.exec(line.trim()))) {
      close();
      blocks.push({ kind: "label", text: match[1].trim() });
    } else {
      close();
      blocks.push({ kind: "p", text: line.trim() });
    }
  }
  return policy;
}

async function main() {
  const policy = parsePolicy(await readFile(source, "utf8"));
  if (!policy.title || policy.sections.length === 0) throw new Error(`no policy in ${source}`);
  const body = [
    licenseHeader(".ts"),
    "// GENERATED from ../docs/privacy-policy.md by scripts/gen-privacy.mjs. Never edit by hand.",
    "",
    'import type { Policy } from "@/lib/privacy";',
    "",
    `export const PRIVACY_POLICY: Policy = ${JSON.stringify(policy, null, 2)};`,
    "",
  ].join("\n");
  await writeFile(target, body);
  console.log(`wrote ${path.relative(root, target)}: ${policy.sections.length} sections`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
