// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { Building2Icon, CircleAlertIcon, UserMinusIcon } from "lucide-react";
import { useState } from "react";

import { ConfirmSheet } from "@/components/confirm-sheet";
import { EmptyState } from "@/components/empty-state";
import { useFreshCode } from "@/components/fresh-code";
import { Field } from "@/components/field";
import { ScreenTitle } from "@/components/manage-shell";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, run, type ApiResult, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { whenLabel } from "@/lib/notifications";
import {
  largestTables,
  megabytes,
  meters,
  tickHadFailures,
  tickIsStale,
  type Meter,
} from "@/lib/usage";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

type Values = Schemas["SystemSettingsOut"];
type Key = keyof Values;
type Building = Schemas["SystemBuildingOut"];
type PageData = {
  settings: Schemas["SystemSettingsView"];
  buildings: Building[];
};

const NOT_SET = -1;
// The server's ranges (design review DR-4).
const KEYS: { key: Key; min: number; max: number }[] = [
  { key: "retention_bookings_days", min: 30, max: 180 },
  { key: "retention_requests_days", min: 7, max: 90 },
  { key: "retention_notifications_days", min: 7, max: 30 },
  { key: "retention_guest_passes_days", min: 1, max: 30 },
  { key: "retention_audit_log_months", min: 12, max: 24 },
];
const AUDIT: Key = "retention_audit_log_months";

const loadPage = async (): Promise<ApiResult<PageData>> => {
  const [settings, buildings] = await Promise.all([
    run(api.GET("/api/system/settings")),
    run(api.GET("/api/system/buildings")),
  ]);
  if (!settings.ok) return settings;
  if (!buildings.ok) return buildings;
  return {
    ok: true,
    data: { settings: settings.data, buildings: buildings.data },
  };
};

/** An empty field means "not set": each building decides. */
function parsed(text: string, min: number, max: number): number | null {
  if (text.trim() === "") return NOT_SET;
  const number = Number(text);
  return Number.isInteger(number) && number >= min && number <= max
    ? number
    : null;
}

// Design 7.1, 7.2 item 8 and 13: usage against the free tiers, retention for every
// building, and who runs each building.
export default function SystemPage() {
  const { state, reload, set } = useLoad(loadPage, { refresh: "off" });
  const [edits, setEdits] = useState<Partial<Record<Key, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{
    building: Building;
    userId: string;
    name: string;
  } | null>(null);

  if (state.status === "error")
    return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  const { settings, buildings } = state.data;

  const textOf = (key: Key) =>
    edits[key] ??
    (settings.values[key] === NOT_SET ? "" : String(settings.values[key]));
  const invalid = KEYS.filter(
    ({ key, min, max }) => parsed(textOf(key), min, max) === null,
  ).map((k) => k.key);
  const changes = Object.fromEntries(
    KEYS.map(({ key, min, max }) => [key, parsed(textOf(key), min, max)] as const).filter(
      ([key, value]) => value !== null && value !== settings.values[key],
    ),
  ) as Partial<Values>;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await run(
      api.PUT("/api/system/settings", { body: changes }),
    );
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
        params: {
          path: { building_id: removing.building.id, user_id: removing.userId },
        },
      }),
    );
    setBusy(false);
    if (!result.ok) return messageFor(result.code); // the sheet shows it (CR-22)
    setRemoving(null);
    toast(he.system.removed);
    reload();
  }

  return (
    <>
      <UsagePanel />

      <ScreenTitle>{he.system.retention}</ScreenTitle>
      <form
        onSubmit={save}
        className="flex flex-col gap-4 rounded-card border-ink bg-surface p-4 shadow-hard-md"
        noValidate
      >
        <p className="text-[13px] text-muted-foreground">
          {he.system.retentionHint}
        </p>
        {KEYS.map(({ key, min, max }) => (
          <Field
            key={key}
            label={he.admin.settings.fields[key]}
            hint={`${
              key === AUDIT
                ? he.system.auditDefault(settings.building_defaults[key])
                : he.system.buildingDefault(settings.building_defaults[key])
            } ${he.system.range(min, max)}`}
            placeholder={he.system.notSet}
            value={textOf(key)}
            onChange={(event) =>
              setEdits((current) => ({ ...current, [key]: event.target.value }))
            }
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            dir="ltr"
            className="text-end placeholder:text-start"
            aria-invalid={invalid.includes(key) || undefined}
          />
        ))}
        {error && <Notice tone="error">{error}</Notice>}
        <Button
          type="submit"
          disabled={
            busy || invalid.length > 0 || Object.keys(changes).length === 0
          }
        >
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
              set({
                settings,
                buildings: buildings.map((b) =>
                  b.id === updated.id ? updated : b,
                ),
              })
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
  // Appointing an admin needs a code from the last 5 minutes (open issue 21).
  const { withFreshCode, sheet: freshCodeSheet } = useFreshCode();

  async function appoint(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await withFreshCode(() =>
      run(
        api.POST("/api/system/buildings/{building_id}/admins", {
          params: { path: { building_id: building.id } },
          body: { email: email.trim() },
        }),
      ),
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
        <p className="text-[13px] text-muted-foreground">
          {he.system.counts(building.active_members, building.spots)}
        </p>
      </div>
      <h4 className="text-[15px] font-semibold">{he.system.admins}</h4>
      {building.admins.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          {he.system.noAdmins}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {building.admins.map((admin) => {
            const name = admin.full_name ?? he.admin.members.noName;
            return (
              <li
                key={admin.user_id}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-[15px]">
                  {name}
                  {admin.status !== "active" && (
                    <span className="text-muted-foreground">
                      {" "}
                      · {he.admin.members.status[admin.status]}
                    </span>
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
        <Button
          type="submit"
          variant="surface"
          disabled={busy || !email.trim()}
        >
          {he.system.appoint}
        </Button>
      </form>
      {freshCodeSheet}
    </section>
  );
}

const loadUsage = () => run(api.GET("/api/system/usage"));

/** Usage against the free tiers, the scheduler and failed notifications (design 13). */
function UsagePanel() {
  const { state, reload } = useLoad(loadUsage);
  const now = useNow();
  const t = he.system;

  if (state.status === "error")
    return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  const usage = state.data;
  const stale = tickIsStale(usage.last_tick, now);
  const failing =
    !stale && tickHadFailures(usage.last_tick, usage.last_ok_tick);
  const faults = usage.notifications_failed + usage.notifications_retrying;
  const tables = largestTables(usage);

  return (
    <>
      <ScreenTitle>{t.usage}</ScreenTitle>
      <section className="flex flex-col gap-4 rounded-card border-ink bg-surface p-4 shadow-hard-md">
        {meters(usage).map((meter) => (
          <UsageMeter key={meter.label} meter={meter} />
        ))}
        <p className="text-[13px] text-muted-foreground">{t.usageHint}</p>
      </section>

      <section className="flex flex-col gap-3 rounded-card border-ink bg-surface p-4 shadow-hard-md">
        <h3 className="text-[16px] font-bold">{t.largest}</h3>
        {tables ? (
          <ol className="flex flex-col gap-1 text-[14px]">
            {tables.map((table) => (
              <li
                key={table.name}
                className="flex items-baseline justify-between gap-3"
              >
                <bdi dir="ltr" className="min-w-0 truncate">
                  {table.name}
                </bdi>
                <span className="shrink-0 text-muted-foreground">
                  <bdi>{table.size}</bdi>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[14px]">{t.largestUnknown}</p>
        )}
        <p className="text-[13px] text-muted-foreground">
          {t.databaseAlert(megabytes(usage.database_alert_bytes))}
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-card border-ink bg-surface p-4 shadow-hard-md">
        <h3 className="text-[16px] font-bold">{t.scheduler}</h3>
        {usage.last_tick && (
          <p className="text-[14px]">
            {t.lastTick(whenLabel(usage.last_tick, now))}
          </p>
        )}
        {stale && (
          <Notice tone="error">
            {usage.last_tick ? t.staleTick : t.neverTicked}
          </Notice>
        )}
        {failing && (
          <Notice tone="error">
            {usage.last_ok_tick
              ? t.failingTick(whenLabel(usage.last_ok_tick, now))
              : t.neverOkTick}
          </Notice>
        )}
        <h3 className="text-[16px] font-bold">{t.faults}</h3>
        {faults === 0 ? (
          <p className="text-[14px]">{t.noFaults}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-[14px]">
            {usage.notifications_failed > 0 && (
              <li>{t.failed(usage.notifications_failed)}</li>
            )}
            {usage.notifications_retrying > 0 && (
              <li>{t.retrying(usage.notifications_retrying)}</li>
            )}
          </ul>
        )}
      </section>
    </>
  );
}

function UsageMeter({ meter }: { meter: Meter }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[14px] font-semibold">{meter.label}</p>
        <p className="shrink-0 text-[13px] text-muted-foreground">
          <bdi>{meter.text}</bdi>
        </p>
      </div>
      {meter.share !== null && (
        <div
          role="meter"
          aria-label={meter.label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(meter.share * 100)}
          aria-valuetext={meter.text}
          className="h-4 overflow-hidden rounded-full border-ink bg-surface"
        >
          <div
            className={meter.near ? "h-full bg-urgent" : "h-full bg-free"}
            style={{ width: `${Math.max(meter.share * 100, 2)}%` }}
          />
        </div>
      )}
      {meter.near && (
        <p className="flex items-center gap-1 text-[13px] font-semibold text-danger">
          <CircleAlertIcon className="size-4" strokeWidth={2.6} aria-hidden />
          {he.system.near}
        </p>
      )}
    </div>
  );
}
