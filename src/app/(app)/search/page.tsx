// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { SearchXIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";

import { useCurrentMe } from "@/components/app-shell";
import { BookSheet, type BookPlan } from "@/components/book-sheet";
import { EmptyState } from "@/components/empty-state";
import { Notice } from "@/components/notice";
import { PeriodFields, QuantityPicker, usePeriod } from "@/components/period-fields";
import { ErrorState, Skeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { placeOf, SEARCH_WINDOW_MINUTES, timesLabel } from "@/lib/bookings";
import { limitsOf, quantityMax, windowMinutes } from "@/lib/limits";
import { useOnline } from "@/lib/online";
import { newRequestHref } from "@/lib/requests";
import { chosenDate, dayOf, lastDate, periodProblem, searchPeriod } from "@/lib/period";
import { formatTime, isLocalTime, localDate, localPeriod, minutesBetween } from "@/lib/time";
import { useDebounced } from "@/lib/use-debounced";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Search = Schemas["SearchOut"];
type Hit = Schemas["SearchSpotOut"];

const MAX_QUANTITY = 20;
// Answers about the chosen period, shown next to the fields rather than as a broken screen.
const PERIOD_ERRORS = new Set(["INVALID_RANGE", "IN_THE_PAST", "TOO_FAR_AHEAD", "BOOKING_TOO_LONG"]);
// Typing a time changes it several times ("1", "14", "14:3", "14:30"): search once it stops (CR-21).
const TYPING_PAUSE_MS = 350;

/** A search answer, tagged with the query it answers, so a stale one can be dimmed. */
type Answer = { key: string; search: Search | null };

// Search and results (design 12.5.2): pick a day, times and how many spots;
// results load as the fields change.
export default function SearchPage() {
  const online = useOnline();
  const limits = limitsOf(useCurrentMe());
  const minutes = windowMinutes(SEARCH_WINDOW_MINUTES, limits);
  const { now, today, value: when, change: setWhen } = usePeriod((at) => searchPeriod(at, minutes));
  const [quantity, setQuantity] = useState(1);
  const [version, setVersion] = useState(0);
  const [selection, setSelection] = useState<{ key: string; ids: string[] }>({ key: "", ids: [] });
  const [plan, setPlan] = useState<BookPlan | null>(null);

  const date = chosenDate(when, today);
  const period =
    date && isLocalTime(when.from) && isLocalTime(when.to) ? localPeriod(date, when.from, when.to) : null;
  // What the API would refuse is shown on the fields, and not asked.
  const problem = periodProblem(when, today, now, limits);
  const query = period && !problem ? `${period.start.toISOString()}|${period.end.toISOString()}` : "";
  const key = `${query}|${version}`;
  const asked = useDebounced(query, TYPING_PAUSE_MS);

  // An answer to a period that changed meanwhile is aborted, not awaited.
  const load = useCallback(
    async (signal: AbortSignal): Promise<ApiResult<Answer>> => {
      const tag = `${asked}|${version}`;
      if (!asked) return { ok: true, data: { key: tag, search: null } };
      const [start = "", end = ""] = asked.split("|");
      const answer = await run(api.GET("/api/search", { params: { query: { start, end } }, signal }));
      return answer.ok ? { ok: true, data: { key: tag, search: answer.data } } : answer;
    },
    [asked, version],
  );
  const { state, reload } = useLoad(load);

  // A new period starts a new selection.
  const selected = selection.key === key ? selection.ids : [];
  const refresh = () => setVersion((v) => v + 1);

  function toggle(spotId: string) {
    const ids = selected.includes(spotId)
      ? selected.filter((id) => id !== spotId)
      : [...selected, spotId].slice(-quantity);
    setSelection({ key, ids });
  }

  function changeQuantity(next: number) {
    setQuantity(next);
    setSelection({ key, ids: selected.slice(-next) });
  }

  /** "Choose this time" on a partly free spot: search its first free stretch. */
  function chooseTime(hit: Hit) {
    const first = hit.free[0];
    if (!first) return;
    const startDate = localDate(first.start);
    setWhen({ day: dayOf(startDate, today), date: startDate, from: formatTime(first.start), to: formatTime(first.end) });
  }

  return (
    <>
      <h1 className="text-[24px] leading-tight font-bold">{he.search.title}</h1>

      <section className="flex flex-col gap-3.5 rounded-card border-ink bg-surface p-4 shadow-hard-md">
        <PeriodFields
          today={today}
          lastDate={lastDate(now, limits)}
          value={when}
          problem={problem}
          onChange={setWhen}
        />
        <QuantityPicker value={quantity} max={quantityMax(MAX_QUANTITY, limits)} onChange={changeQuantity} />
      </section>

      {!period ? (
        <Notice tone="error">{he.common.required}</Notice>
      ) : problem ? null : state.status === "loading" ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <span className="sr-only">{he.common.loading}</span>
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : state.status === "error" ? (
        PERIOD_ERRORS.has(state.code) ? (
          <Notice tone="error">{messageFor(state.code)}</Notice>
        ) : (
          <ErrorState code={state.code} onRetry={reload} />
        )
      ) : (
        state.data.search && (
          <Results
            search={state.data.search}
            stale={state.data.key !== key}
            quantity={quantity}
            selected={selected}
            onToggle={toggle}
            onUseTime={chooseTime}
            onBook={(spots) => setPlan({ start: state.data.search!.start, end: state.data.search!.end, spots })}
            online={online}
          />
        )
      )}

      <BookSheet plan={plan} onClose={() => setPlan(null)} onBooked={refresh} />
    </>
  );
}

function Results({
  search,
  stale,
  quantity,
  selected,
  onToggle,
  onUseTime,
  onBook,
  online,
}: {
  search: Search;
  stale: boolean;
  quantity: number;
  selected: string[];
  onToggle: (spotId: string) => void;
  onUseTime: (hit: Hit) => void;
  onBook: (spots: { spot_id: string; number: string }[]) => void;
  online: boolean;
}) {
  const full = search.spots.filter((s) => s.full);
  const partial = search.spots.filter((s) => !s.full);
  // The chosen spots first, then the best of the rest, up to the quantity.
  const chosen = [
    ...full.filter((s) => selected.includes(s.spot_id)),
    ...full.filter((s) => !selected.includes(s.spot_id)),
  ].slice(0, quantity);
  const missing = quantity - chosen.length;
  // The form books what is free first, then asks the building for the rest (design 7.9).
  const askHref = newRequestHref({ start: search.start, end: search.end, quantity });

  if (search.spots.length === 0) {
    return (
      <EmptyState
        Icon={SearchXIcon}
        body={he.search.empty}
        action={
          <Button asChild variant="secondary">
            <Link href={askHref} className="no-underline">
              {he.search.sendRequest}
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className={cn("flex flex-col gap-3.5 transition-opacity", stale && "opacity-60")} aria-busy={stale}>
      {full.length > 0 && (
        <section className="flex flex-col gap-2.5" aria-label={he.search.full}>
          <h2 className="text-[17px] font-bold">{he.search.full}</h2>
          {full.map((hit) => {
            const on = selected.includes(hit.spot_id);
            return (
              <button
                key={hit.spot_id}
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(hit.spot_id)}
                className={cn(
                  "flex min-h-16 items-center justify-between gap-3 rounded-card border-ink px-4 py-3 text-start shadow-hard-md",
                  on ? "bg-free" : "bg-surface",
                )}
              >
                <span className="flex flex-col">
                  <span className="text-[20px] font-bold">{he.spot(hit.number)}</span>
                  <span className={cn("text-[14px]", on ? "text-foreground" : "text-muted-foreground")}>
                    {[he.search.freeAll, placeOf(hit)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {on && (
                  <span className="rounded-full border-2 border-ink bg-surface px-3 py-1 text-[13px] font-bold">
                    {he.search.chosen}
                  </span>
                )}
              </button>
            );
          })}
        </section>
      )}

      {missing > 0 && (
        <section className="flex flex-col gap-3 rounded-card border-ink bg-chip p-4 shadow-hard-md">
          <p className="text-[16px] font-semibold">{he.search.missing(missing)}</p>
          <Button asChild variant="secondary">
            <Link href={askHref} className="no-underline">
              {he.search.sendRequest}
            </Link>
          </Button>
        </section>
      )}

      {partial.length > 0 && (
        <section className="flex flex-col gap-2.5" aria-label={he.search.partial}>
          <h2 className="text-[17px] font-bold">{he.search.partial}</h2>
          {partial.map((hit) => (
            <div
              key={hit.spot_id}
              className="flex flex-col gap-2.5 rounded-card border-ink bg-surface px-4 py-3 shadow-hard-md"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[20px] font-bold">{he.spot(hit.number)}</span>
                <span className="text-[14px] text-muted-foreground">{placeOf(hit)}</span>
              </div>
              <CoverageBar search={search} hit={hit} />
              <p className="text-[14px]">{he.search.freeParts(timesLabel(hit.free))}</p>
              <Button variant="surface" onClick={() => onUseTime(hit)}>
                {he.search.useTime}
              </Button>
            </div>
          ))}
        </section>
      )}

      {chosen.length > 0 && (
        <>
          {/* Room for the floating button, so it never covers the last card. */}
          <div className="h-16" aria-hidden />
          <div className="fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-md px-5">
            <Button
              size="lg"
              className="w-full shadow-hard-lg"
              disabled={stale || !online}
              onClick={() => onBook(chosen.map(({ spot_id, number }) => ({ spot_id, number })))}
            >
              {he.search.book(chosen.length)}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/** Which part of the searched period the spot is free, as green on the bar. */
function CoverageBar({ search, hit }: { search: Search; hit: Hit }) {
  const total = minutesBetween(search.start, search.end) || 1;
  return (
    <div
      role="img"
      aria-label={he.search.coverage(timesLabel(hit.free))}
      className="relative h-4 overflow-hidden rounded-full border-2 border-ink bg-chip"
    >
      {hit.free.map((part) => (
        <span
          key={part.start}
          className="absolute inset-y-0 bg-free"
          style={{
            insetInlineStart: `${(minutesBetween(search.start, part.start) / total) * 100}%`,
            width: `${(minutesBetween(part.start, part.end) / total) * 100}%`,
          }}
        />
      ))}
    </div>
  );
}
