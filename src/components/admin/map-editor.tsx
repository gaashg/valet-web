// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useRef, useState } from "react";

import { ChoiceChip } from "@/components/choice-chip";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  arrowStep,
  changedSpots,
  compareLabels,
  markBox,
  marksOf,
  MIDDLE_MARK,
  moveMark,
  polygonCenter,
  rectPolygon,
  resizeMark,
  svgPoints,
  type Marks,
  type Point,
} from "@/lib/admin";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type PlanMap = Schemas["MapOut"];
type Spot = Schemas["AdminSpotOut"];

/**
 * Mark spots on one floor's plan (design 7.2): pick a spot, then drag a
 * rectangle over it, tap two opposite corners, or use the arrow keys (CR-14).
 * Positions are fractions of the image, so they survive a new image of the
 * same plan. Mount with a key per map.
 *
 * The page holds the marks (`marks`, `onMarks`), so switching floors or
 * reloading keeps what isn't saved yet (CR-15).
 *
 * The image link expires after 10 minutes (design 6.2). If it no longer loads,
 * onImageExpired asks the page for a new one.
 */
export function MapEditor({
  map,
  spots,
  marks,
  onMarks,
  onSaved,
  onImageExpired,
}: {
  map: PlanMap;
  spots: Spot[];
  marks: Marks;
  onMarks: (marks: Marks) => void;
  onSaved: () => void;
  onImageExpired?: () => void;
}) {
  const original = marksOf(map);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ start: Point; end: Point } | null>(null);
  // The first of two taps, waiting for the opposite corner.
  const [corner, setCorner] = useState<Point | null>(null);
  // The plan was pressed with no spot chosen (a mouse on a wide screen may not see the chips).
  const [pickFirst, setPickFirst] = useState(false);
  const [busy, setBusy] = useState(false);
  const overlay = useRef<HTMLDivElement>(null);

  // The spots to offer: this floor's, and any already on this plan. With no
  // floor match (floors not filled in yet), every active spot.
  const onFloor = spots.filter((s) => s.is_active && s.floor === map.floor);
  const offered = (onFloor.length > 0 ? onFloor : spots.filter((s) => s.is_active))
    .concat(spots.filter((s) => s.map_id === map.id && !(s.is_active && s.floor === map.floor)))
    .filter((spot, index, all) => all.findIndex((s) => s.id === spot.id) === index)
    .sort((a, b) => compareLabels(a.number, b.number));
  const numberOf = new Map(spots.map((s) => [s.id, s.number]));
  const marked = Object.entries(marks).filter((entry): entry is [string, Point[]] => entry[1] !== null);
  const changes = changedSpots(original, marks);
  const selectedLabel = selected ? he.spot(numberOf.get(selected) ?? "?") : null;
  const selectedMark = selected ? marks[selected] : null;

  function select(id: string | null) {
    setSelected(id);
    setCorner(null);
    setPickFirst(false);
  }

  /** A finished mark: store it, and move on to the next spot that isn't marked yet. */
  function place(spotId: string, polygon: Point[]) {
    const next = { ...marks, [spotId]: polygon };
    onMarks(next);
    select(offered.find((s) => !next[s.id])?.id ?? null);
  }

  function at(event: React.PointerEvent): Point {
    const box = overlay.current!.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
  }

  function onDown(event: React.PointerEvent) {
    if (!selected) return setPickFirst(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = at(event);
    setDrag({ start: point, end: point });
  }

  function onMove(event: React.PointerEvent) {
    if (drag) setDrag({ start: drag.start, end: at(event) });
  }

  function onUp(event: React.PointerEvent) {
    if (!drag || !selected) return;
    const end = at(event);
    setDrag(null);
    const dragged = rectPolygon(drag.start, end);
    if (dragged) return place(selected, dragged);
    // A tap: the first sets a corner, the second the opposite one.
    if (!corner) return setCorner(end);
    setCorner(null);
    const tapped = rectPolygon(corner, end);
    if (tapped) place(selected, tapped);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape" && corner) {
      event.preventDefault();
      setCorner(null);
      return;
    }
    const step = arrowStep(event.key, event.shiftKey);
    if (!selected || !step) return;
    event.preventDefault();
    setCorner(null);
    const current = marks[selected];
    const next = !current ? MIDDLE_MARK : event.altKey ? resizeMark(current, step) : moveMark(current, step);
    onMarks({ ...marks, [selected]: next });
  }

  async function save() {
    setBusy(true);
    const result = await run(
      api.PUT("/api/admin/maps/{map_id}/positions", {
        params: { path: { map_id: map.id } },
        body: { positions: changes.map((id) => ({ spot_id: id, polygon: marks[id] ?? null })) },
      }),
    );
    setBusy(false);
    if (result.ok) {
      toast(he.admin.maps.marksSaved);
      onSaved();
    } else toast(messageFor(result.code), { tone: "error" });
  }

  const draft = drag ? rectPolygon(drag.start, drag.end, 0) : null;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-muted-foreground">
        {he.admin.maps.marked(offered.filter((s) => marks[s.id]).length, offered.length)}
      </p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[15px] font-semibold">{he.admin.maps.pickSpot}</legend>
        <p className="text-[13px] text-muted-foreground">{he.admin.maps.markHint}</p>
        {offered.length === 0 && <Notice>{he.admin.maps.noSpots}</Notice>}
        <div className="flex flex-wrap gap-2">
          {offered.map((spot) => (
            <ChoiceChip
              key={spot.id}
              selected={spot.id === selected}
              onToggle={() => select(spot.id === selected ? null : spot.id)}
              className={spot.id === selected ? "bg-primary" : marks[spot.id] ? "bg-free/40" : undefined}
            >
              {spot.number}
            </ChoiceChip>
          ))}
        </div>
      </fieldset>
      {/* A press on the plan before a spot is chosen: say what comes first. */}
      {pickFirst && !selected && <Notice>{he.admin.maps.pickFirst}</Notice>}
      {map.image_url ? (
        // Image coordinates run left to right whatever the text direction.
        <div
          dir="ltr"
          className="relative w-full overflow-hidden rounded-small border-ink bg-surface"
          style={{ aspectRatio: `${map.width} / ${map.height}` }}
        >
          {/* A signed URL from storage; next/image would need the storage host configured. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={map.image_url}
            alt=""
            className="absolute inset-0 size-full select-none"
            draggable={false}
            onError={onImageExpired}
          />
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
            {marked.map(([id, polygon]) => (
              <polygon
                key={id}
                points={svgPoints(polygon)}
                vectorEffect="non-scaling-stroke"
                className={cn("stroke-ink stroke-2", id === selected ? "fill-primary/70" : "fill-free/55")}
              />
            ))}
            {draft && (
              <polygon
                points={svgPoints(draft)}
                vectorEffect="non-scaling-stroke"
                className="fill-primary/50 stroke-ink stroke-2 [stroke-dasharray:4]"
              />
            )}
          </svg>
          {marked.map(([id, polygon]) => {
            const [x, y] = polygonCenter(polygon);
            return (
              <span
                key={id}
                aria-hidden
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-surface px-1.5 text-[12px] leading-4 font-bold"
                style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
              >
                {numberOf.get(id) ?? "?"}
              </span>
            );
          })}
          {corner && (
            <span
              data-testid="corner"
              aria-hidden
              className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-primary"
              style={{ left: `${corner[0] * 100}%`, top: `${corner[1] * 100}%` }}
            />
          )}
          <div
            ref={overlay}
            role="application"
            tabIndex={0}
            aria-label={selectedLabel ? he.admin.maps.overlay(selectedLabel) : he.admin.maps.overlayIdle}
            className={cn(
              "absolute inset-0 focus-visible:-outline-offset-4",
              selected ? "cursor-crosshair touch-none" : "touch-auto",
            )}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={onKeyDown}
          />
        </div>
      ) : (
        <Notice tone="error">{he.admin.maps.noImage}</Notice>
      )}
      {/* Where the selected spot's mark is, read out as it moves. */}
      <p aria-live="polite" className="sr-only">
        {selectedLabel && selectedMark ? he.admin.maps.markAt(selectedLabel, ...markBox(selectedMark)) : ""}
      </p>

      {selected && marks[selected] && (
        <Button variant="surface" onClick={() => onMarks({ ...marks, [selected]: null })}>
          {he.admin.maps.clear}
        </Button>
      )}
      {changes.length > 0 && <p className="text-[13px] font-semibold">{he.admin.maps.unsaved}</p>}
      <Button size="lg" onClick={save} disabled={busy || changes.length === 0} needsNetwork>
        {he.admin.maps.saveMarks}
      </Button>
    </div>
  );
}
