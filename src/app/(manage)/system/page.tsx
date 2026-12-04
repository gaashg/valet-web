// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { Building2Icon, UserMinusIcon } from "lucide-react";
import { useState } from "react";

import { ConfirmSheet } from "@/components/confirm-sheet";
import { EmptyState } from "@/components/empty-state";
import { Field } from "@/components/field";
import { ScreenTitle } from "@/components/manage-shell";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { useLoad } from "@/lib/use-load";
import { he } from "@/strings/he";

type Values = Schemas["SystemSettingsOut"];
type Key = keyof Values;
type Building = Schemas["SystemBuildingOut"];
type PageData = { settings: Schemas["SystemSettingsView"]; buildings: Building[] };

const NOT_SET = -1;
const KEYS: { key: Key; max: number }[] = [
  { key: "retention_bookings_days", max: 3650 },
  { key: "retention_requests_days", max: 3650 },
  { key: "retention_notifications_days", max: 3650 },
  { key: "retention_guest_passes_days", max: 3650 },
  { key: "retention_audit_log_months", max: 120 },
];

const loadPage = async (): Promise<ApiResult<PageData>> => {
  const [settings, buildings] = await Promise.all([
    run(api.GET("/api/system/settings")),
    run(api.GET("/api/system/buildings")),
  ]);
  if (!settings.ok) return settings;
  if (!buildings.ok) return buildings;
  return { ok: true, data: { settings: settings.data, buildings: buildings.data } };
};

/** An empty field means "not set": each building decides. */
function parsed(text: string, max: number): number | null {
  if (text.trim() === "") return NOT_SET;
  const number = Number(text);
  return Number.isInteger(number) && number >= 1 && number <= max ? number : null;
}

// Design 7.1 and 7.2 item 8: retention for every building, and who runs each building.
export default function SystemPage() {
  const { state, reload, set } = useLoad(loadPage);
  const [edits, setEdits] = useState<Partial<Record<Key, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ building: Building; userId: string; name: string } | null>(null);

  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  const { settings, buildings } = state.data;

  const textOf = (key: Key) =>
    edits[key] ?? (settings.values[key] === NOT_SET ? "" : String(settings.values[key]));
  const invalid = KEYS.filter(({ key, max }) => parsed(textOf(key), max) === null).map((k) => k.key);
  const changes = Object.fromEntries(
    KEYS.map(({ key, max }) => [key, parsed(textOf(key), max)] as const).filter(
      ([key, value]) => value !== null && value !== settings.values[key],
    ),
  ) as Partial<Values>;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await run(api.PUT("/api/system/settings", { body: changes }));
    setBusy(false);
    if (!result.ok) {
      setError(messageFor(result.code));
      return;
    }
    set({ settings: result.data, buildings });
    setEdits({});
    toast(he.system.saved);
  }

  async function remove() {
    if (!removing) return;
    setBusy(true);
    const result = await run(
      api.POST("/api/system/buildings/{building_id}/admins/{user_id}/remove", {
        params: { path: { building_id: removing.building.id, user_id: removing.userId } },
      }),
    );
    setBusy(false);
    setRemoving(null);
    if (result.ok) {
      toast(he.system.removed);
      reload();
    } else toast(messageFor(result.code), { tone: "error" });
  }

  return (
    <>
      <ScreenTitle>{he.system.retention}</ScreenTitle>
      <form
        onSubmit={save}
        className="flex flex-col gap-4 rounded-card border-ink bg-surface p-4 shadow-hard-md"
        noValidate
      >
        <p className="text-[13px] text-muted-foreground">{he.system.retentionHint}</p>
        {KEYS.map(({ key, max }) => (
          <Field
            key={key}
            label={he.admin.settings.fields[key]}
            hint={he.system.buildingDefault(settings.building_defaults[key])}
            placeholder={he.system.notSet}
            value={textOf(key)}
            onChange={(event) => setEdits((current) => ({ ...current, [key]: event.target.value }))}
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            dir="ltr"
            className="text-end placeholder:text-start"
            aria-invalid={invalid.includes(key) || undefined}
          />
        ))}
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" disabled={busy || invalid.length > 0 || Object.keys(changes).length === 0}>
          {he.common.save}
        </Button>
      </form>

      <ScreenTitle>{he.system.buildings}</ScreenTitle>
      {buildings.length === 0 ? (
        <EmptyState Icon={Building2Icon} body={he.system.noBuildings} />
      ) : (
        buildings.map((building) => (
          <BuildingCard
            key={building.id}
            building={building}
            onAppointed={(updated) =>
              set({ settings, buildings: buildings.map((b) => (b.id === updated.id ? updated : b)) })
            }
            onRemove={(userId, name) => setRemoving({ building, userId, name })}
          />
        ))
      )}

      <ConfirmSheet
        question={removing ? he.system.confirmRemove(removing.name) : null}
        busy={busy}
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}

function BuildingCard({
  building,
  onAppointed,
  onRemove,
}: {
  building: Building;
  onAppointed: (building: Building) => void;
  onRemove: (userId: string, name: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function appoint(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await run(
      api.POST("/api/system/buildings/{building_id}/admins", {
        params: { path: { building_id: building.id } },
        body: { email: email.trim() },
      }),
    );
    setBusy(false);
    if (!result.ok) {
      setError(messageFor(result.code));
      return;
    }
    setEmail("");
    toast(he.system.appointed);
    onAppointed(result.data);
  }

  return (
    <section className="flex flex-col gap-3 rounded-card border-ink bg-surface p-4 shadow-hard-md">
      <div>
        <h3 className="text-[19px] font-bold">{building.name}</h3>
        <p className="text-[13px] text-muted-foreground">{he.system.counts(building.active_members, building.spots)}</p>
      </div>
      <h4 className="text-[15px] font-semibold">{he.system.admins}</h4>
      {building.admins.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">{he.system.noAdmins}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {building.admins.map((admin) => {
            const name = admin.full_name ?? he.admin.members.noName;
            return (
              <li key={admin.user_id} className="flex items-center justify-between gap-2">
                <span className="text-[15px]">
                  {name}
                  {admin.status !== "active" && (
                    <span className="text-muted-foreground"> · {he.admin.members.status[admin.status]}</span>
                  )}
                </span>
                <Button
                  variant="surface"
                  size="icon"
                  aria-label={he.system.remove(name)}
                  onClick={() => onRemove(admin.user_id, name)}
                >
                  <UserMinusIcon strokeWidth={2.6} aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={appoint} className="flex flex-col gap-3" noValidate>
        <Field
          label={he.system.appointEmail}
          hint={he.system.appointHint}
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="off"
          inputMode="email"
          dir="ltr"
          error={error}
        />
        <Button type="submit" variant="surface" disabled={busy || !email.trim()}>
          {he.system.appoint}
        </Button>
      </form>
    </section>
  );
}
