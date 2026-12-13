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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";
import { cleanBuildingName } from "@/lib/admin";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { reloadMe } from "@/lib/me-reload";
import { he } from "@/strings/he";

type Building = Schemas["BuildingOut"];

const FIELD = "building-name";

/**
 * The building's name (2026-12-11). `first`: the admin area's first step, while no
 * building admin saved a name; otherwise the rename in the settings.
 */
export function BuildingNameForm({
  building,
  first = false,
  onSaved,
}: {
  building: Building;
  first?: boolean;
  onSaved: (building: Building) => void;
}) {
  const [text, setText] = useState(building.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = cleanBuildingName(text);
  // The first time, keeping the working name is a choice too.
  const unchanged = !first && name === building.name;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (name === null) {
      setError(he.admin.name.invalid);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await run(api.PUT("/api/admin/building/name", { body: { name } }));
    setBusy(false);
    if (!result.ok) {
      setError(messageFor(result.code));
      return;
    }
    setText(result.data.name);
    reloadMe(); // the header shows the name
    if (!first) toast(he.admin.name.saved);
    onSaved(result.data);
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-3 rounded-card border-ink bg-surface p-4 shadow-hard-md">
      {first && <p className="text-[15px]">{he.admin.name.intro}</p>}
      <div className="flex flex-col gap-2">
        <Label htmlFor={FIELD}>{he.admin.name.label}</Label>
        <Input
          id={FIELD}
          value={text}
          maxLength={60}
          autoComplete="off"
          aria-invalid={name === null || undefined}
          aria-describedby={`${FIELD}-hint`}
          onChange={(event) => setText(event.target.value)}
        />
        <p id={`${FIELD}-hint`} className="text-[13px] text-muted-foreground">{he.admin.name.hint}</p>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" size={first ? "lg" : "default"} variant={first ? "primary" : "surface"} disabled={busy || unchanged}>
        {first ? he.admin.name.start : he.admin.name.save}
      </Button>
    </form>
  );
}
