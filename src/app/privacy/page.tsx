// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Metadata } from "next";
import Link from "next/link";

import { AuthScreen } from "@/components/auth-screen";
import { Button } from "@/components/ui/button";
import { boldRuns, type PolicyBlock } from "@/lib/privacy";
import { he } from "@/strings/he";
import { PRIVACY_POLICY } from "@/strings/privacy.he";

// The screen's name in the browser tab and for screen readers (CR-24).
export const metadata: Metadata = { title: he.privacy.title };

/** Public: from signup, the consent screen and /about (design review DR-16). The text is
 * docs/privacy-policy.md, generated into strings/privacy.he.ts. */
export default function PrivacyPage() {
  return (
    <AuthScreen title={he.privacy.title}>
      <Blocks blocks={PRIVACY_POLICY.blocks} />
      {PRIVACY_POLICY.sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-2.5">
          <h2 className="text-[17px] font-bold">{section.title}</h2>
          <Blocks blocks={section.blocks} />
        </section>
      ))}
      <Button asChild variant="link">
        <Link href="/">{he.common.back}</Link>
      </Button>
    </AuthScreen>
  );
}

function Blocks({ blocks }: { blocks: PolicyBlock[] }) {
  return blocks.map((block, index) => <Block key={index} block={block} />);
}

function Block({ block }: { block: PolicyBlock }) {
  switch (block.kind) {
    case "p":
      return (
        <p className="text-[15px]">
          <Text text={block.text} />
        </p>
      );
    case "label":
      return <h3 className="pt-1 text-[15px] font-bold">{block.text}</h3>;
    case "note":
      return (
        <p className="rounded-small border-ink bg-chip p-3 text-[14px]">
          <Text text={block.text} />
        </p>
      );
    case "list":
      return (
        <ul className="flex list-disc flex-col gap-1.5 ps-5 text-[15px]">
          {block.items.map((item) => (
            <li key={item.text}>
              <Text text={item.text} />
              {item.sub.length > 0 && (
                <ul className="mt-1 flex list-[circle] flex-col gap-1 ps-5">
                  {item.sub.map((line) => (
                    <li key={line}>
                      <Text text={line} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      );
    case "table":
      // A phone is too narrow for the policy's tables: each row is a box, its first cell
      // the heading and the others labelled with their column's name.
      return (
        <ul className="flex flex-col gap-2 text-[14px]">
          {block.rows.map((row) => (
            <li key={row.join("|")} className="flex flex-col gap-1 rounded-small border-ink bg-chip p-3">
              <p className="font-bold">
                <Text text={row[0] ?? ""} />
              </p>
              {row.slice(1).map((cell, column) => (
                <p key={column}>
                  <span className="font-semibold">{block.head[column + 1]}: </span>
                  <Text text={cell} />
                </p>
              ))}
            </li>
          ))}
        </ul>
      );
  }
}

function Text({ text }: { text: string }) {
  return boldRuns(text).map((run, index) =>
    run.bold ? <strong key={index}>{run.text}</strong> : <span key={index}>{run.text}</span>,
  );
}
