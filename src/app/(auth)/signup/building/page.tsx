// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { ChoiceChip } from "@/components/choice-chip";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { pathFor, saveJoinDraft } from "@/lib/flow";
import { useMeOrLogin } from "@/lib/guards";
import { useHasInvite } from "@/lib/use-invite";
import { he } from "@/strings/he";

// Signup step 2: the building code, then the resident's spots or "אין לי חנייה".
export default function SignupBuildingPage() {
  const router = useRouter();
  const me = useMeOrLogin();
  const hasInvite = useHasInvite();
  const [code, setCode] = useState("");
  const [building, setBuilding] = useState<Schemas["BuildingPreviewOut"] | null>(null);
  const [checkedCode, setCheckedCode] = useState("");
  const [spots, setSpots] = useState<string[]>([]);
  const spotsLabel = useId();
  const [noSpot, setNoSpot] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me.status !== "ready") return;
    const target = pathFor(me.me, hasInvite);
    if (target !== "/signup/building") router.replace(target);
  }, [me, hasInvite, router]);

  if (me.status === "error") return <ErrorState code={me.code} onRetry={me.reload} />;
  if (me.status !== "ready") return <ScreenSkeleton />;

  async function onCheck(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const joinCode = code.trim().toUpperCase();
    const result = await run(api.POST("/api/join/check", { body: { join_code: joinCode } }));
    setBusy(false);
    if (result.ok) {
      setBuilding(result.data);
      setCheckedCode(joinCode);
      setSpots([]);
      setNoSpot(false);
    } else {
      setBuilding(null);
      setError(result.code === "INVALID_JOIN_CODE" ? he.signup.invalidCode : messageFor(result.code));
    }
  }

  function toggleSpot(label: string) {
    setNoSpot(false);
    setSpots((current) => (current.includes(label) ? current.filter((s) => s !== label) : [...current, label]));
  }

  function onNext() {
    if (!building) return;
    if (!noSpot && spots.length === 0) {
      setError(he.signup.pickSpotOrNone);
      return;
    }
    saveJoinDraft({ joinCode: checkedCode, buildingName: building.building_name, spots: noSpot ? [] : spots });
    router.push("/signup/details");
  }

  return (
    <AuthScreen title={he.signup.buildingTitle} step={he.signup.stepOf(2, 3)}>
      <form onSubmit={onCheck} className="flex items-end gap-3" noValidate>
        <div className="flex-1">
          <Field
            label={he.fields.joinCode}
            hint={building ? undefined : he.signup.joinCodeHint}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            className="text-center font-semibold tracking-[0.2em] uppercase"
            required
          />
        </div>
        <Button type="submit" variant="secondary" disabled={busy || code.trim().length < 4} className={building ? "" : "mb-6"}>
          {he.signup.checkCode}
        </Button>
      </form>

      {building && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-[20px] font-semibold">{he.signup.building(building.building_name)}</legend>
          <p id={spotsLabel} className="text-[15px] font-semibold">
            {he.signup.chooseSpots}
          </p>
          <p className="-mt-2 text-[13px] text-muted-foreground">{he.signup.chooseSpotsHint}</p>
          {building.spots.length === 0 && <p className="text-[15px]">{he.signup.noSpotsListed}</p>}
          {/* The legend names the building; this names the chips (CR-25). */}
          <div role="group" aria-labelledby={spotsLabel} className="flex flex-wrap gap-2">
            {building.spots.map((label) => (
              <ChoiceChip key={label} selected={spots.includes(label)} onToggle={() => toggleSpot(label)}>
                {he.spot(label)}
              </ChoiceChip>
            ))}
          </div>
          <ChoiceChip
            selected={noSpot}
            onToggle={() => {
              setNoSpot(!noSpot);
              setSpots([]);
            }}
            className="self-start"
          >
            {he.signup.noSpot}
          </ChoiceChip>
        </fieldset>
      )}

      {error && <Notice tone="error">{error}</Notice>}

      {building && (
        <Button size="lg" onClick={onNext}>
          {he.common.next}
        </Button>
      )}
    </AuthScreen>
  );
}
