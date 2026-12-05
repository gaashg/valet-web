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
import { compareLabels, polygonCenter, rectPolygon, svgPoints, type Point } from "@/lib/admin";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type PlanMap = Schemas["MapOut"];
type Spot = Schemas["AdminSpotOut"];
type Marks = Record<string, Point[] | null>;

function samePolygon(a: Point[] | null | undefined, b: Point[] | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return a.length === b.length && a.every(([x, y], i) => x === b[i]?.[0] && y === b[i]?.[1]);
}

/**
 * Mark spots on one floor's plan (design 7.2): pick a spot, then drag a
 * rectangle over it. Positions are fractions of the image, so they survive
 * a new image of the same plan. Mount with a key per map.
 *
 * The image link expires after 10 minutes (design 6.2). If it no longer loads,
 * onImageExpired asks the page for a new one, without remounting: marks not
 * saved yet stay.
 */
export function MapEditor({
  map,
  spots,
  onSaved,
  onImageExpired,
}: {
  map: PlanMap;
  spots: Spot[];
  onSaved: () => void;
  onImageExpired?: () => void;
}) {
  const original: Marks = Object.fromEntries(map.spots.map((s) => [s.spot_id, s.polygon as Point[]]));
  const [marks, setMarks] = useState<Marks>(original);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ start: Point; end: Point } | null>(null);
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
  const changes = Object.keys({ ...original, ...marks }).filter((id) => !samePolygon(original[id], marks[id]));

  function at(event: React.PointerEvent): Point {
    const box = overlay.current!.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
  }

  function onDown(event: React.PointerEvent) {
    if (!selected) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = at(event);
    setDrag({ start: point, end: point });
  }

  function onMove(event: React.PointerEvent) {
    if (drag) setDrag({ start: drag.start, end: at(event) });
  }

  function onUp(event: React.PointerEvent) {
    if (!drag || !selected) return;
    const polygon = rectPolygon(drag.start, at(event));
    setDrag(null);
    if (!polygon) return;
    const next = { ...marks, [selected]: polygon };
    setMarks(next);
    // Move on to the next spot that isn't marked yet.
    const after = offered.find((s) => !next[s.id]);
    setSelected(after?.id ?? null);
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
          <div
            ref={overlay}
            className={cn("absolute inset-0", selected ? "cursor-crosshair touch-none" : "touch-auto")}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => setDrag(null)}
          />
        </div>
      ) : (
        <Notice tone="error">{he.admin.maps.noImage}</Notice>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[15px] font-semibold">{he.admin.maps.pickSpot}</legend>
        <p className="text-[13px] text-muted-foreground">{he.admin.maps.markHint}</p>
        <div className="flex flex-wrap gap-2">
          {offered.map((spot) => (
            <ChoiceChip
              key={spot.id}
              selected={spot.id === selected}
              onToggle={() => setSelected(spot.id === selected ? null : spot.id)}
              className={spot.id === selected ? "bg-primary" : marks[spot.id] ? "bg-free/40" : undefined}
            >
              {spot.number}
            </ChoiceChip>
          ))}
        </div>
      </fieldset>
      {selected && marks[selected] && (
        <Button variant="surface" onClick={() => setMarks({ ...marks, [selected]: null })}>
          {he.admin.maps.clear}
        </Button>
      )}
      {changes.length > 0 && <p className="text-[13px] font-semibold">{he.admin.maps.unsaved}</p>}
      <Button size="lg" onClick={save} disabled={busy || changes.length === 0}>
        {he.admin.maps.saveMarks}
      </Button>
    </div>
  );
}
