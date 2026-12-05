// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { ChevronRightIcon, ScrollTextIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { EmptyState } from "@/components/empty-state";
import { ScreenTitle } from "@/components/manage-shell";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { actionLabel, actorLabel, auditDetails, logWhen, type AuditEntry } from "@/lib/audit";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

const PAGE = 50; // the server's maximum
const loadPage = (before?: number) => run(api.GET("/api/admin/audit", { params: { query: { before, limit: PAGE } } }));
const loadFirst = () => loadPage();

// Design 10.2, screen 18: the building's audit log, newest first. Read-only; the
// server sends names and safe detail keys only, never a message's text.
export default function AuditLogPage() {
  const { state, reload, set } = useLoad(loadFirst, { refresh: "off" });
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = he.admin.log;

  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  const { items, next_before: next } = state.data;

  async function more() {
    if (next === null) return;
    setBusy(true);
    setError(null);
    const result = await loadPage(next);
    setBusy(false);
    if (!result.ok) {
      setError(messageFor(result.code));
      return;
    }
    set({ items: [...items, ...result.data.items], next_before: result.data.next_before });
  }

  return (
    <>
      <ScreenTitle
        action={
          <Button asChild variant="link">
            <Link href="/admin/settings">
              <ChevronRightIcon className="size-5" strokeWidth={2.4} aria-hidden />
              {t.back}
            </Link>
          </Button>
        }
      >
        {t.title}
      </ScreenTitle>
      <p className="text-[13px] text-muted-foreground">{t.hint}</p>

      {items.length === 0 ? (
        <EmptyState Icon={ScrollTextIcon} body={t.empty} />
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((entry) => (
            <Entry key={entry.id} entry={entry} now={now} />
          ))}
        </ol>
      )}

      {error && <Notice tone="error">{error}</Notice>}
      {next !== null && (
        <Button variant="surface" onClick={more} disabled={busy}>
          {t.more}
        </Button>
      )}
    </>
  );
}

function Entry({ entry, now }: { entry: AuditEntry; now: Date }) {
  const t = he.admin.log;
  const details = auditDetails(entry);
  return (
    <li className="flex flex-col gap-1 rounded-card border-ink bg-surface p-4 shadow-hard-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[16px] font-bold">{actionLabel(entry.action)}</p>
        <time dateTime={entry.at} className="shrink-0 text-[13px] text-muted-foreground">
          {logWhen(entry.at, now)}
        </time>
      </div>
      <p className="text-[14px]">{t.by(actorLabel(entry))}</p>
      {entry.subject && <p className="text-[14px]">{t.about(entry.subject)}</p>}
      {details.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-[13px] text-muted-foreground">
          {details.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </li>
  );
}
