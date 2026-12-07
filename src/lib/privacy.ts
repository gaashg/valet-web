// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// The privacy policy as /privacy shows it, generated from ../docs/privacy-policy.md
// (npm run gen:privacy), and the version a resident agrees to (design review DR-16).

/** Raise it after a material change to the policy: everyone is asked to agree again. */
export const PRIVACY_VERSION = 1;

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

/** Whether a resident must agree to the policy before going on. */
export function needsConsent(version: number | null | undefined): boolean {
  return (version ?? 0) < PRIVACY_VERSION;
}
