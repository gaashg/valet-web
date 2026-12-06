// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { ImageUpIcon, MapIcon, Trash2Icon } from "lucide-react";
import { useRef, useState } from "react";

import { MapEditor } from "@/components/admin/map-editor";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { ChipRadioGroup } from "@/components/choice-chip";
import { EmptyState } from "@/components/empty-state";
import { Field } from "@/components/field";
import { ScreenTitle } from "@/components/manage-shell";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { compareLabels, marksOf, unsavedDrafts, type Marks } from "@/lib/admin";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { uploadPlan } from "@/lib/api/upload";
import { prepareImage } from "@/lib/image";
import { useLeaveGuard } from "@/lib/leave-guard";
import { useLoad } from "@/lib/use-load";
import { he } from "@/strings/he";

type PageData = { maps: Schemas["MapOut"][]; spots: Schemas["AdminSpotOut"][] };

const loadPage = async (): Promise<ApiResult<PageData>> => {
  const [maps, spots] = await Promise.all([run(api.GET("/api/admin/maps")), run(api.GET("/api/admin/spots"))]);
  if (!maps.ok) return maps;
  if (!spots.ok) return spots;
  // openapi-fetch widens the [x, y] tuples to number[]; the API sends pairs.
  return { ok: true, data: { maps: maps.data as Schemas["MapOut"][], spots: spots.data } };
};

/** The least time between two new links for one map's image. */
const LINK_REFRESH_GAP_MS = 60_000;

/** The map's image link: the fresh one, if it was fetched for the link the page has now. */
function newestLink(map: { image_url: string | null }, fresh: { loaded: string; url: string } | undefined) {
  return fresh && fresh.loaded === map.image_url ? fresh.url : map.image_url;
}

const PROBLEMS = {
  unreadable: he.admin.maps.unreadable,
  too_small: he.admin.maps.tooSmall,
  too_large: he.errors.IMAGE_TOO_LARGE,
} as const;

// Design 7.2: one plan image per floor, with the spots marked on it.
export default function MapsPage() {
  const { state, reload } = useLoad(loadPage, { refresh: "off" });
  const [chosen, setChosen] = useState<string | null>(null);
  const [newFloor, setNewFloor] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; floor: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadFloor = useRef("");
  // The newest image link per map (CR-18), kept with the link the page loaded, so a
  // reload with a new image never shows an old one.
  const [freshLinks, setFreshLinks] = useState<Record<string, { loaded: string; url: string }>>({});
  const lastRefresh = useRef(new Map<string, number>());
  // Marks not saved yet, per map (CR-15): they stay when the admin switches floors,
  // and a reload drops the ones that were saved or whose plan is gone.
  const [drafts, setDrafts] = useState<Record<string, Marks>>({});
  const [loadedData, setLoadedData] = useState<PageData | null>(null);
  if (state.status === "ready" && state.data !== loadedData) {
    setLoadedData(state.data);
    setDrafts(unsavedDrafts(drafts, state.data.maps));
  }
  const unsaved = state.status === "ready" && Object.keys(unsavedDrafts(drafts, state.data.maps)).length > 0;
  useLeaveGuard(unsaved ? he.admin.maps.leaveQuestion : null);

  /**
   * A new link after the image failed, each time it fails (a fresh link expires too),
   * but at most once a minute per map (CR-15). Every answer signs a new link, so an
   * image that is really broken would otherwise ask again and again.
   */
  async function refreshLink(mapId: string, loaded: string | null) {
    const now = Date.now();
    const last = lastRefresh.current.get(mapId);
    if (!loaded || (last !== undefined && now - last < LINK_REFRESH_GAP_MS)) return;
    lastRefresh.current.set(mapId, now);
    const result = await run(api.GET("/api/admin/maps"));
    const fresh = result.ok ? result.data.find((m) => m.id === mapId)?.image_url : null;
    if (fresh) setFreshLinks((before) => ({ ...before, [mapId]: { loaded, url: fresh } }));
  }

  function pickFile(floor: string) {
    uploadFloor.current = floor;
    setError(null);
    fileInput.current?.click();
  }

  async function upload(file: File) {
    const floor = uploadFloor.current;
    setUploading(true);
    const prepared = await prepareImage(file);
    if (!prepared.ok) {
      setUploading(false);
      setError(PROBLEMS[prepared.problem]);
      return;
    }
    const result = await uploadPlan(floor, prepared.blob);
    setUploading(false);
    if (!result.ok) {
      setError(messageFor(result.code));
      return;
    }
    toast(he.admin.maps.uploaded);
    setNewFloor("");
    setChosen(result.data.id);
    reload();
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    const result = await run(api.DELETE("/api/admin/maps/{map_id}", { params: { path: { map_id: deleting.id } } }));
    setBusy(false);
    if (!result.ok) return messageFor(result.code); // the sheet shows it (CR-22)
    setDeleting(null);
    toast(he.admin.maps.deleted);
    setChosen(null);
    reload();
  }

  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  const maps = [...state.data.maps].sort((a, b) => compareLabels(a.floor, b.floor));
  const current = maps.find((m) => m.id === chosen) ?? maps[0] ?? null;

  return (
    <>
      <ScreenTitle>{he.admin.maps.title}</ScreenTitle>
      <p className="text-[15px]">{he.admin.maps.intro}</p>
      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void upload(file);
        }}
      />
      {error && <Notice tone="error">{error}</Notice>}

      {maps.length === 0 ? (
        <EmptyState Icon={MapIcon} body={he.admin.maps.empty} />
      ) : (
        <>
          <ChipRadioGroup
            label={he.admin.maps.floor}
            hideLabel
            options={maps.map((map) => ({ value: map.id, label: he.admin.spots.floor(map.floor) }))}
            value={current?.id ?? null}
            onChange={setChosen}
          />
          {current && (
            <section className="flex flex-col gap-3 rounded-card border-ink bg-surface p-4 shadow-hard-md">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[19px] font-bold">{he.admin.spots.floor(current.floor)}</h3>
                <div className="flex gap-2">
                  <Button
                    variant="surface"
                    size="icon"
                    aria-label={he.admin.maps.replace}
                    disabled={uploading}
                    needsNetwork
                    onClick={() => pickFile(current.floor)}
                  >
                    <ImageUpIcon strokeWidth={2.6} aria-hidden />
                  </Button>
                  <Button
                    variant="surface"
                    size="icon"
                    aria-label={he.admin.maps.delete}
                    onClick={() => setDeleting({ id: current.id, floor: current.floor })}
                  >
                    <Trash2Icon strokeWidth={2.6} aria-hidden />
                  </Button>
                </div>
              </div>
              <MapEditor
                key={current.id}
                map={{ ...current, image_url: newestLink(current, freshLinks[current.id]) }}
                spots={state.data.spots}
                marks={drafts[current.id] ?? marksOf(current)}
                onMarks={(marks) => setDrafts((before) => ({ ...before, [current.id]: marks }))}
                onSaved={reload}
                onImageExpired={() => void refreshLink(current.id, current.image_url)}
              />
            </section>
          )}
        </>
      )}

      <section className="flex flex-col gap-3 rounded-card border-ink bg-surface p-4 shadow-hard-md">
        <Field
          label={he.admin.maps.floor}
          hint={he.admin.maps.floorHint}
          value={newFloor}
          onChange={(event) => setNewFloor(event.target.value)}
          maxLength={16}
        />
        <Button onClick={() => pickFile(newFloor.trim())} disabled={uploading || !newFloor.trim()} needsNetwork>
          <ImageUpIcon strokeWidth={2.6} aria-hidden />
          {uploading ? he.admin.maps.uploading : he.admin.maps.upload}
        </Button>
      </section>

      <ConfirmSheet
        question={deleting ? he.admin.maps.confirmDelete(deleting.floor) : null}
        confirmLabel={he.admin.maps.delete}
        busy={busy}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
