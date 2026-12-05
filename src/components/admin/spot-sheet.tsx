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

import { ChoiceChip } from "@/components/choice-chip";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api, run, type ApiFailure, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { he } from "@/strings/he";

type Spot = Schemas["AdminSpotOut"];
type Member = Schemas["MemberOut"];

/**
 * Add a spot, or edit one: its details, whether it is active, and its
 * residents (design 7.2). Mount it with a key per spot, so it starts fresh.
 * `onCreated` tells the list that a new spot exists, while the sheet stays open
 * because its residents failed to save.
 */
export function SpotSheet({
  spot,
  members,
  onSaved,
  onCreated,
}: {
  spot: Spot | null;
  members: Member[];
  onSaved: (message: string) => void;
  onCreated?: () => void;
}) {
  const [number, setNumber] = useState(spot?.number ?? "");
  const [floor, setFloor] = useState(spot?.floor ?? "");
  const [entrance, setEntrance] = useState(spot?.entrance ?? "");
  const [notes, setNotes] = useState(spot?.notes ?? "");
  const [active, setActive] = useState(spot?.is_active ?? true);
  const initialResidents = spot?.residents.map((r) => r.user_id) ?? [];
  const [residents, setResidents] = useState<string[]>(initialResidents);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);
  // The spot once it exists: saving again after its residents failed edits it,
  // rather than adding it again and hearing that its number is taken (CR-13).
  const [savedId, setSavedId] = useState<string | null>(spot?.id ?? null);
  const [residentsFailed, setResidentsFailed] = useState(false);
  // The server refused to turn the spot off: bookings were added since the list loaded.
  const [refused, setRefused] = useState(false);
  const turningOff = spot !== null && spot.is_active && !active;
  const cancels = turningOff && (refused || spot.future_bookings > 0);

  function toggle(userId: string) {
    setResidents((current) => (current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId]));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setResidentsFailed(false);
    const details = { number: number.trim(), floor: floor.trim(), entrance: entrance.trim(), notes: notes.trim() };
    const saved = savedId
      ? await run(
          api.PATCH("/api/admin/spots/{spot_id}", {
            params: { path: { spot_id: savedId } },
            body: { ...details, is_active: active, cancel_bookings: cancels },
          }),
        )
      : await run(api.POST("/api/admin/spots", { body: details }));
    if (!saved.ok) {
      setBusy(false);
      if (saved.code === "SPOT_HAS_BOOKINGS") {
        setRefused(true); // the warning below asks again; saving now confirms
        return;
      }
      setError(saved);
      return;
    }
    const changed =
      residents.length !== initialResidents.length || residents.some((id) => !initialResidents.includes(id));
    if (changed) {
      const assigned = await run(
        api.PUT("/api/admin/spots/{spot_id}/residents", {
          params: { path: { spot_id: saved.data.id } },
          body: { user_ids: residents },
        }),
      );
      if (!assigned.ok) {
        setBusy(false);
        setError(assigned);
        setResidentsFailed(true);
        if (!savedId) onCreated?.();
        setSavedId(saved.data.id);
        return;
      }
    }
    onSaved(spot ? he.admin.spots.saved : he.admin.spots.created);
  }

  const numberError = error?.code === "SPOT_NUMBER_TAKEN" ? messageFor(error.code) : null;
  const listed = members.filter((m) => m.status !== "left");

  return (
    <SheetContent aria-describedby={undefined}>
      <SheetHeader>
        <SheetTitle>{spot ? he.admin.spots.editTitle(spot.number) : he.admin.spots.newTitle}</SheetTitle>
      </SheetHeader>
      <form onSubmit={save} className="flex flex-col gap-4" noValidate>
        <Field
          label={he.admin.spots.number}
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          maxLength={16}
          required
          error={numberError}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label={he.admin.spots.floorField}
            value={floor}
            onChange={(event) => setFloor(event.target.value)}
            maxLength={16}
          />
          <Field
            label={he.admin.spots.entranceField}
            value={entrance}
            onChange={(event) => setEntrance(event.target.value)}
            maxLength={32}
          />
        </div>
        <p className="-mt-2 text-[13px] text-muted-foreground">{he.admin.spots.entranceHint}</p>
        <div className="flex flex-col gap-2">
          <Label htmlFor="spot-notes">{he.admin.spots.notes}</Label>
          <Textarea
            id="spot-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={500}
            aria-describedby="spot-notes-hint"
          />
          <p id="spot-notes-hint" className="text-[13px] text-muted-foreground">
            {he.admin.spots.notesHint}
          </p>
        </div>
        {spot && (
          <div className="flex flex-col gap-2">
            <ChoiceChip selected={active} onToggle={() => setActive((value) => !value)} className="self-start">
              {he.admin.spots.active}
            </ChoiceChip>
            <p className="text-[13px] text-muted-foreground">{he.admin.spots.activeHint}</p>
            {cancels && (
              <Notice tone="error">
                {he.admin.spots.deactivateWarning(refused ? null : spot.future_bookings)}
              </Notice>
            )}
          </div>
        )}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[15px] font-semibold">{he.admin.spots.residents}</legend>
          {listed.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">{he.admin.spots.noMembers}</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {listed.map((member) => (
                  <ChoiceChip
                    key={member.user_id}
                    selected={residents.includes(member.user_id)}
                    onToggle={() => toggle(member.user_id)}
                  >
                    {member.full_name ?? he.admin.members.noName}
                  </ChoiceChip>
                ))}
              </div>
              <p className="text-[13px] text-muted-foreground">{he.admin.spots.residentsHint}</p>
            </>
          )}
        </fieldset>
        {error && !numberError && (
          <Notice tone="error">
            {residentsFailed && <>{he.admin.spots.residentsFailed} </>}
            {messageFor(error.code)}
          </Notice>
        )}
        <Button type="submit" size="lg" variant={cancels ? "urgent" : undefined} disabled={busy || !number.trim()}>
          {cancels ? he.admin.spots.deactivateAndCancel : he.common.save}
        </Button>
      </form>
    </SheetContent>
  );
}
