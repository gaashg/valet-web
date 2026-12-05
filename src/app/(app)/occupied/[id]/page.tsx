// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CircleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { placeOf } from "@/lib/bookings";
import { answerFromSearch, POLL_MS, timelineText, type Answer, type Report } from "@/lib/occupied";
import { useOnline } from "@/lib/online";
import { formatTime } from "@/lib/time";
import { useLink } from "@/lib/use-link";
import { useLoad } from "@/lib/use-load";
import { he } from "@/strings/he";

/** A notification's answer, as a new object per link. */
function answerLink(search: string): { answer: Answer } | null {
  const answer = answerFromSearch(search);
  return answer && { answer };
}

function sendAnswer(id: string, answer: Answer) {
  return run(api.POST("/api/occupied/{report_id}/answer", { params: { path: { report_id: id } }, body: { answer } }));
}

// "החנייה שלי תפוסה" (design 7.8, 12.5.3). The resident of the spot follows the
// report here; whoever was asked to move answers here. A notification's button
// opens it with ?answer=coming|not_me, and the answer goes at once.
export default function OccupiedPage() {
  const { id } = useParams<{ id: string }>();
  const load = useCallback(
    () => run(api.GET("/api/occupied/{report_id}", { params: { path: { report_id: id } } })),
    [id],
  );
  const { state, reload, set } = useLoad(load);
  const [link] = useLink(answerLink);
  // The link last answered: each link answers once, strict mode or not (CR-19).
  const answered = useRef<object | null>(null);
  const ready = state.status === "ready" ? state.data : null;
  const open = ready?.status === "open";

  useEffect(() => {
    if (!link || !ready?.can_answer || answered.current === link) return;
    answered.current = link;
    sendAnswer(id, link.answer).then((answer) => {
      if (answer.ok) set(answer.data);
      else toast(messageFor(answer.code), { tone: "error" });
    });
  }, [link, ready, id, set]);

  // Answers arrive while the report is open.
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [open, reload]);

  if (state.status === "loading") return <ScreenSkeleton />;
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  return state.data.role === "owner" ? (
    <OwnerView report={state.data} onChange={set} />
  ) : (
    <AskedView report={state.data} onChange={set} />
  );
}

function Header({ title, report }: { title: string; report: Report }) {
  const place = placeOf(report);
  return (
    <section className="flex flex-col gap-1 rounded-card border-ink bg-urgent px-4 py-3.5 text-urgent-foreground shadow-hard-lg">
      <h1 className="flex items-center gap-2 text-[22px] leading-tight font-bold">
        <CircleAlertIcon className="size-6 shrink-0" strokeWidth={2.6} aria-hidden />
        {title}
      </h1>
      {place && <p className="text-[14px]">{place}</p>}
    </section>
  );
}

function OwnerView({ report, onChange }: { report: Report; onChange: (report: Report) => void }) {
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  const open = report.status === "open";
  const answered = report.timeline.some((item) => item.type === "answer");

  async function resolve() {
    setBusy(true);
    const answer = await run(
      api.POST("/api/occupied/{report_id}/resolve", { params: { path: { report_id: report.id } } }),
    );
    setBusy(false);
    if (!answer.ok) return toast(messageFor(answer.code), { tone: "error" });
    toast(he.occupied.resolved);
    onChange(answer.data);
  }

  return (
    <>
      <Header title={he.occupied.title(report.number, formatTime(report.reported_at))} report={report} />

      <section aria-label={he.occupied.timelineLabel} className="rounded-card border-ink bg-surface px-4 py-3 shadow-hard-md">
        <ol className="flex flex-col gap-2.5">
          {report.timeline.map((item, index) => (
            <li key={index} className="flex gap-3 text-[15px]">
              <span className="w-12 shrink-0 font-semibold tabular-nums">{formatTime(item.at)}</span>
              <span>{timelineText(item)}</span>
            </li>
          ))}
        </ol>
        {open && !answered && <p className="mt-3 text-[14px] text-muted-foreground">{he.occupied.waiting}</p>}
      </section>

      {!open && (
        <Notice tone={report.status === "resolved" ? "success" : "info"}>
          {report.status === "resolved" ? he.occupied.closedResolved : he.occupied.closedExpired}
        </Notice>
      )}

      {open && (
        <Button variant="free" size="lg" disabled={busy || !online} onClick={resolve}>
          {he.occupied.resolve}
        </Button>
      )}
      <Button asChild variant="surface" size="lg">
        <Link href="/search" className="no-underline">
          {he.occupied.alternative}
        </Link>
      </Button>
    </>
  );
}

function AskedView({ report, onChange }: { report: Report; onChange: (report: Report) => void }) {
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  const booker = report.role === "booker";

  async function answer(value: Answer) {
    setBusy(true);
    const result = await sendAnswer(report.id, value);
    setBusy(false);
    if (!result.ok) return toast(messageFor(result.code), { tone: "error" });
    onChange(result.data);
  }

  return (
    <>
      <Header
        title={booker ? he.occupied.askBookerTitle(report.number) : he.occupied.askResidentTitle(report.number)}
        report={report}
      />
      <p className="text-[16px] font-semibold">
        {booker ? he.occupied.askBooker(report.number) : he.occupied.askResident(report.number)}
      </p>

      {report.my_answer ? (
        <Notice tone="success">
          {report.my_answer === "coming" ? he.occupied.answeredComing : he.occupied.answeredNotMe}
        </Notice>
      ) : report.can_answer ? (
        <div className="flex flex-col gap-3">
          <Button variant="free" size="lg" disabled={busy || !online} onClick={() => answer("coming")}>
            {he.occupied.coming}
          </Button>
          <Button variant="surface" size="lg" disabled={busy || !online} onClick={() => answer("not_me")}>
            {he.occupied.notMe}
          </Button>
        </div>
      ) : (
        <Notice>{he.occupied.closed}</Notice>
      )}
    </>
  );
}
