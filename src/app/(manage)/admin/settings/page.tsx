// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { LockIcon, RefreshCwIcon, ScrollTextIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { BuildingNameForm } from "@/components/admin/building-name";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { ScreenTitle } from "@/components/manage-shell";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { isHourMinute, looksLikeCode } from "@/lib/admin";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

type Settings = Schemas["BuildingSettings"];
type Key = keyof Settings;
type PageData = { settings: Schemas["AdminSettingsOut"]; building: Schemas["BuildingOut"] };

const loadPage = async (): Promise<ApiResult<PageData>> => {
  const [settings, building] = await Promise.all([
    run(api.GET("/api/admin/settings")),
    run(api.GET("/api/admin/building")),
  ]);
  if (!settings.ok) return settings;
  if (!building.ok) return building;
  return { ok: true, data: { settings: settings.data, building: building.data } };
};

// How each setting is edited. Bounds match the server's, to catch typos early.
type NumberField = { key: Key; kind: "number"; min: number; max: number; hours?: true };
// Minutes the 5-minute tick can keep (design review DR-18).
type ChoiceField = { key: Key; kind: "choice"; choices: readonly number[] };
type FieldSpec =
  | NumberField
  | ChoiceField
  | { key: Key; kind: "time" }
  | { key: Key; kind: "text" }
  | { key: Key; kind: "line" };

const MINUTES = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120] as const;

const GROUPS: { title: string; fields: FieldSpec[] }[] = [
  {
    title: he.admin.settings.groups.bookings,
    fields: [
      { key: "max_booking_minutes", kind: "number", min: 0.5, max: 168, hours: true },
      { key: "max_days_ahead", kind: "number", min: 1, max: 90 },
      { key: "max_future_bookings", kind: "number", min: 1, max: 50 },
      { key: "reminder_minutes_before_end", kind: "choice", choices: MINUTES },
      { key: "overstay_grace_minutes", kind: "choice", choices: MINUTES },
    ],
  },
  {
    title: he.admin.settings.groups.requests,
    fields: [
      { key: "request_hours_start", kind: "time" },
      { key: "request_hours_end", kind: "time" },
    ],
  },
  {
    title: he.admin.settings.groups.invites,
    fields: [{ key: "max_spots_per_invite", kind: "number", min: 1, max: 10 }],
  },
  {
    title: he.admin.settings.groups.guests,
    fields: [
      { key: "guest_pass_minutes_after_end", kind: "number", min: 0, max: 1440 },
      { key: "guest_arrival_instructions", kind: "text" },
      { key: "guest_address", kind: "line" },
    ],
  },
  {
    title: he.admin.settings.groups.retention,
    fields: [
      // Design review DR-4. The audit log's is the system admin's alone.
      { key: "retention_bookings_days", kind: "number", min: 30, max: 180 },
      { key: "retention_requests_days", kind: "number", min: 7, max: 90 },
      { key: "retention_notifications_days", kind: "number", min: 7, max: 30 },
      { key: "retention_guest_passes_days", kind: "number", min: 1, max: 30 },
    ],
  },
];
const SPECS = GROUPS.flatMap((group) => group.fields);

/** A setting as the form shows it. The booking length is in hours. */
function shown(spec: FieldSpec, value: Settings[Key]): string {
  if (spec.kind === "number" && spec.hours) return String(Number(value) / 60);
  return String(value);
}

/** A form value back in the API's shape, or null when it isn't valid. */
function parsed(spec: FieldSpec, text: string): Settings[Key] | null {
  if (spec.kind === "text" || spec.kind === "line") return text.trim();
  if (spec.kind === "time") return isHourMinute(text) ? text : null;
  if (spec.kind === "choice") return spec.choices.includes(Number(text)) ? Number(text) : null;
  const number = Number(text);
  if (text.trim() === "" || !Number.isFinite(number) || number < spec.min || number > spec.max) return null;
  return spec.hours ? Math.round((number * 60) / 10) * 10 : Math.round(number);
}

// Design 7.1: the building's rules. A value the system admin set for every
// building is shown locked.
export default function SettingsPage() {
  const { state, reload, set } = useLoad(loadPage, { refresh: "off" });
  const [edits, setEdits] = useState<Partial<Record<Key, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);

  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  const { settings, building } = state.data;
  const locked = new Set(settings.locked);

  const textOf = (spec: FieldSpec) => edits[spec.key] ?? shown(spec, settings.values[spec.key]);
  const invalid = SPECS.filter((spec) => !locked.has(spec.key) && parsed(spec, textOf(spec)) === null).map((s) => s.key);
  const changes = Object.fromEntries(
    SPECS.filter((spec) => !locked.has(spec.key) && edits[spec.key] !== undefined)
      .map((spec) => [spec.key, parsed(spec, textOf(spec))] as const)
      .filter(([key, value]) => value !== null && value !== settings.values[key]),
  ) as Partial<Settings>;
  const textFor = (key: Key) => textOf(SPECS.find((spec) => spec.key === key)!);
  // "HH:MM" strings compare in time order.
  const hoursOutOfOrder = textFor("request_hours_start") >= textFor("request_hours_end");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await run(api.PATCH("/api/admin/settings", { body: changes }));
    setBusy(false);
    if (!result.ok) {
      setError(messageFor(result.code));
      return;
    }
    set({ settings: result.data, building });
    setEdits({});
    toast(he.admin.settings.saved);
  }

  async function rotate() {
    setBusy(true);
    const result = await run(api.POST("/api/admin/building/join-code"));
    setBusy(false);
    if (!result.ok) return messageFor(result.code); // the sheet shows it (CR-22)
    setConfirmRotate(false);
    set({ settings, building: result.data });
    toast(he.admin.settings.rotated);
  }

  return (
    <>
      <ScreenTitle>{he.admin.settings.title}</ScreenTitle>

      <BuildingNameForm building={building} onSaved={(saved) => set({ settings, building: saved })} />

      <section className="flex flex-col gap-3 rounded-card border-ink bg-surface p-4 shadow-hard-md">
        <h3 className="text-[17px] font-bold">{he.admin.settings.joinCode}</h3>
        <p dir="ltr" className="text-center font-mono text-[28px] font-bold tracking-widest select-all">
          {building.join_code}
        </p>
        <p className="text-[13px] text-muted-foreground">{he.admin.settings.joinCodeHint}</p>
        <Button variant="surface" onClick={() => setConfirmRotate(true)} disabled={busy}>
          <RefreshCwIcon strokeWidth={2.6} aria-hidden />
          {he.admin.settings.rotate}
        </Button>
      </section>

      <form onSubmit={save} className="flex flex-col gap-4" noValidate>
        {GROUPS.map((group) => (
          <fieldset key={group.title} className="flex flex-col gap-4 rounded-card border-ink bg-surface p-4 shadow-hard-md">
            <legend className="sr-only">{group.title}</legend>
            <h3 aria-hidden className="text-[17px] font-bold">
              {group.title}
            </h3>
            {group.fields.map((spec) => {
              const id = `setting-${spec.key}`;
              const isLocked = locked.has(spec.key);
              const isInvalid = invalid.includes(spec.key);
              const hint =
                spec.key === "guest_arrival_instructions"
                  ? he.admin.settings.guestHint
                  : spec.key === "guest_address"
                    ? he.admin.settings.addressHint
                    : isLocked
                    ? he.admin.settings.locked
                    : spec.kind === "number" && !spec.hours
                    ? he.admin.settings.defaultAndRange(shown(spec, settings.defaults[spec.key]), spec.min, spec.max)
                    : he.admin.settings.default(shown(spec, settings.defaults[spec.key]));
              // DR-17: the instructions show on a page anyone with the link can open.
              const codeWarning =
                spec.key === "guest_arrival_instructions" &&
                looksLikeCode(textOf(spec), he.admin.settings.codeWords);
              const common = {
                id,
                value: textOf(spec),
                disabled: isLocked,
                "aria-invalid": isInvalid || undefined,
                "aria-describedby": codeWarning ? `${id}-hint ${id}-code` : `${id}-hint`,
              };
              const update = (value: string) => setEdits((current) => ({ ...current, [spec.key]: value }));
              return (
                <div key={spec.key} className="flex flex-col gap-2">
                  <Label htmlFor={id} className="flex items-center gap-1.5">
                    {isLocked && <LockIcon className="size-4" strokeWidth={2.6} aria-hidden />}
                    {he.admin.settings.fields[spec.key]}
                  </Label>
                  {spec.kind === "text" ? (
                    <Textarea {...common} maxLength={1000} onChange={(event) => update(event.target.value)} />
                  ) : spec.kind === "line" ? (
                    <Input {...common} maxLength={300} onChange={(event) => update(event.target.value)} />
                  ) : spec.kind === "choice" ? (
                    <select
                      {...common}
                      onChange={(event) => update(event.target.value)}
                      className={cn(
                        "h-12 w-full rounded-small border-ink bg-surface px-4 flat:border-2 text-base text-foreground",
                        "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        "disabled:opacity-60",
                      )}
                    >
                      {/* A value from before the 5-minute steps stays visible until it's changed. */}
                      {!spec.choices.includes(Number(common.value)) && (
                        <option value={common.value}>{common.value}</option>
                      )}
                      {spec.choices.map((minutes) => (
                        <option key={minutes} value={String(minutes)}>
                          {he.admin.settings.minutes(minutes)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      {...common}
                      type={spec.kind === "time" ? "time" : "number"}
                      inputMode={spec.kind === "number" ? (spec.hours ? "decimal" : "numeric") : undefined}
                      min={spec.kind === "number" ? spec.min : undefined}
                      max={spec.kind === "number" ? spec.max : undefined}
                      step={spec.kind === "number" && spec.hours ? 0.5 : spec.kind === "time" ? 600 : 1}
                      dir="ltr"
                      className="text-end"
                      onChange={(event) => update(event.target.value)}
                    />
                  )}
                  <p id={`${id}-hint`} className="text-[13px] text-muted-foreground">
                    {hint}
                  </p>
                  {spec.key === "guest_arrival_instructions" && (
                    // Always there, so the warning is spoken once when it appears, not on every key.
                    <p id={`${id}-code`} role="status" className="text-[13px] font-bold text-danger empty:hidden">
                      {codeWarning ? he.admin.settings.codeWarning : ""}
                    </p>
                  )}
                </div>
              );
            })}
            {group.title === he.admin.settings.groups.requests && hoursOutOfOrder && (
              <Notice tone="error">{he.admin.settings.hoursOrder}</Notice>
            )}
          </fieldset>
        ))}
        {error && <Notice tone="error">{error}</Notice>}
        <Button
          type="submit"
          size="lg"
          disabled={busy || invalid.length > 0 || hoursOutOfOrder || Object.keys(changes).length === 0}
        >
          {he.common.save}
        </Button>
      </form>

      <Button asChild variant="surface" size="lg">
        <Link href="/admin/settings/log">
          <ScrollTextIcon strokeWidth={2.6} aria-hidden />
          {he.admin.settings.openLog}
        </Link>
      </Button>

      <ConfirmSheet
        question={confirmRotate ? he.admin.settings.confirmRotate : null}
        confirmLabel={he.admin.settings.rotate}
        busy={busy}
        onConfirm={rotate}
        onCancel={() => setConfirmRotate(false)}
      />
    </>
  );
}
