// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useState } from "react";

import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { he } from "@/strings/he";

type Report = Schemas["ImportOut"];

/**
 * Import spots from a pasted list (design 7.2): check first, then apply.
 * The server applies nothing while any line has a problem.
 */
export function ImportSheet({ onApplied }: { onApplied: (message: string) => void }) {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState<{ text: string; report: Report } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(apply: boolean) {
    setBusy(true);
    setError(null);
    const result = await run(api.POST("/api/admin/spots/import", { body: { csv: text, apply } }));
    setBusy(false);
    if (!result.ok) {
      setError(messageFor(result.code));
      return;
    }
    if (apply && result.data.applied) {
      onApplied(he.admin.import.applied(result.data.created.length, result.data.updated.length));
      return;
    }
    setChecked({ text, report: result.data });
  }

  const report = checked?.text === text ? checked.report : null;
  const ready = report !== null && report.problems.length === 0 && report.created.length + report.updated.length > 0;

  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>{he.admin.import.title}</SheetTitle>
        <SheetDescription>{he.admin.import.hint}</SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-2">
        <Label htmlFor="import-text">{he.admin.import.field}</Label>
        <Textarea
          id="import-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          dir="auto"
          rows={8}
          maxLength={100_000}
          className="font-mono text-[14px]"
          placeholder={he.admin.import.placeholder}
        />
      </div>
      {report && (
        <Notice tone={report.problems.length > 0 ? "error" : "info"}>
          <p>{he.admin.import.summary(report.created.length, report.updated.length, report.unchanged.length)}</p>
          {report.problems.length > 0 && (
            <>
              <p className="mt-2">{he.admin.import.problemsTitle}</p>
              <ul className="mt-1 list-disc ps-5 font-normal">
                {report.problems.map((problem) => (
                  <li key={`${problem.line}-${problem.problem}`}>
                    {he.admin.import.line(problem.line)}: {he.admin.import.problems[problem.problem]}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="surface" onClick={() => send(false)} disabled={busy || !text.trim()} needsNetwork>
          {he.admin.import.check}
        </Button>
        <Button onClick={() => send(true)} disabled={busy || !ready} needsNetwork>
          {he.admin.import.apply}
        </Button>
      </div>
    </SheetContent>
  );
}
