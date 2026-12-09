// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// The privacy policy as /privacy shows it, generated from ../docs/privacy-policy.md
// (npm run gen:privacy), and whether a resident must agree to it (design review DR-16).
// The version number lives only in the API (app/privacy.py), which gives it in /api/me
// as privacy_current (open issue 29).

export type PolicyBlock =
  | { kind: "p" | "label" | "note"; text: string }
  | { kind: "list"; items: { text: string; sub: string[] }[] }
  | { kind: "table"; head: string[]; rows: string[][] };

export type Policy = {
  title: string;
  blocks: PolicyBlock[];
  sections: { title: string; blocks: PolicyBlock[] }[];
};

export type Run = { text: string; bold: boolean };

/** A line's "**bold**" parts, in order. An unclosed "**" stays as text. */
export function boldRuns(text: string): Run[] {
  const runs: Run[] = [];
  const parts = text.split("**");
  const closed = parts.length % 2 === 1;
  parts.forEach((part, index) => {
    const bold = index % 2 === 1 && (closed || index < parts.length - 1);
    const value = bold || index % 2 === 0 ? part : `**${part}`;
    if (value) runs.push({ text: value, bold });
  });
  return runs;
}

/** Whether a resident must agree to the policy before going on: never agreed, or agreed
 * to an older version than the API's current one. */
export function needsConsent(agreed: number | null | undefined, current: number): boolean {
  return (agreed ?? 0) < current;
}
