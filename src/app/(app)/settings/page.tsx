// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { BellRingIcon, ExternalLinkIcon, SendIcon } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { useCurrentMe } from "@/components/app-shell";
import { Card } from "@/components/card";
import { DeleteAccount } from "@/components/delete-account";
import { EmailChange } from "@/components/email-change";
import { LogoutEverywhere } from "@/components/logout-everywhere";
import { DownloadMyData, MyDetails } from "@/components/my-details";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { SwitchRow } from "@/components/switch-row";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { refreshUnread } from "@/lib/notifications";
import { disablePush, enablePush, pushSupport, readPushEnv, subscribedFor } from "@/lib/push";
import { isLocalTime } from "@/lib/time";
import { useLoad } from "@/lib/use-load";
import { he } from "@/strings/he";

type Settings = Schemas["NotificationSettingsOut"];
type Channel = Schemas["NotificationChannel"];

const loadSettings = () => run(api.GET("/api/profile/notifications"));

const CHANNELS = ["push", "telegram"] as const satisfies readonly Channel[];

const noSubscribe = () => () => {};

/** What push can do on this device; null while rendering on the server. */
function usePushSupport() {
  return useSyncExternalStore(
    noSubscribe,
    () => pushSupport(readPushEnv()),
    () => null,
  );
}

// Settings: notifications (design 10.3, 10.4: this phone's push, Telegram, which of
// them get each notification (open issue 7), a test message, the optional notifications), building requests (7.9),
// the design theme (11.3) and deleting the account (6.6).
export default function SettingsPage() {
  const me = useCurrentMe();
  const { state, reload, set } = useLoad(loadSettings, { refresh: "off" });
  const [busy, setBusy] = useState(false);

  if (state.status === "loading") return <ScreenSkeleton />;
  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;

  const settings = state.data;
  const ownsSpot = me.memberships.some((m) => m.status === "active" && m.spots.length > 0);
  const both = settings.push_devices > 0 && settings.telegram_connected;

  async function update(change: Schemas["NotificationSettingsIn"]) {
    setBusy(true);
    const answer = await run(api.PATCH("/api/profile/notifications", { body: change }));
    setBusy(false);
    if (answer.ok) set(answer.data);
    else toast(messageFor(answer.code), { tone: "error" });
  }

  async function sendTest() {
    setBusy(true);
    const answer = await run(api.POST("/api/profile/notifications/test"));
    setBusy(false);
    void refreshUnread();
    if (!answer.ok) return toast(messageFor(answer.code), { tone: "error" });
    const results = [answer.data.push, answer.data.telegram].filter(Boolean);
    if (results.length === 0) toast(he.settings.testNoChannel);
    else if (results.includes("gone")) {
      toast(he.settings.testGone, { tone: "error" });
      reload();
    } else if (results.includes("failed")) toast(he.settings.testFailed, { tone: "error" });
    else toast(he.settings.testSent);
  }

  return (
    <>
      <h1 className="text-[24px] leading-tight font-bold">{he.settings.title}</h1>

      <Card title={he.details.title} level={2}>
        <MyDetails me={me} />
        <EmailChange me={me} />
      </Card>

      <Card title={he.settings.channels} level={2}>
        <p className="text-[14px] text-muted-foreground">{he.settings.channelsHelp}</p>
        <PushSection settings={settings} onChange={set} busy={busy} setBusy={setBusy} />
        <hr className="border-t-2 border-dashed border-ink/30" />
        <TelegramSection settings={settings} onChange={set} reload={reload} busy={busy} setBusy={setBusy} />

        {both && (
          <div className="flex flex-col gap-2">
            <h3 className="text-[15px] font-bold">{he.settings.sendTo}</h3>
            <p className="text-[13px] text-muted-foreground">{he.settings.sendToHelp}</p>
            {CHANNELS.map((channel) => (
              <SwitchRow
                key={channel}
                label={channel === "push" ? he.settings.push.title : he.settings.telegram.title}
                help={channel === "push" ? he.settings.sendToPush : he.settings.sendToTelegram}
                checked={settings.channels.includes(channel)}
                disabled={busy}
                onChange={(on) =>
                  update({
                    channels: on ? [...settings.channels, channel] : settings.channels.filter((c) => c !== channel),
                  })
                }
              />
            ))}
            {settings.channels.length === 0 && <Notice tone="info">{he.settings.noneChosen}</Notice>}
          </div>
        )}

        <Button variant="surface" disabled={busy} onClick={sendTest} needsNetwork>
          <SendIcon strokeWidth={2.6} aria-hidden />
          {he.settings.test}
        </Button>
      </Card>

      <Card title={he.settings.optional} level={2}>
        {ownsSpot && (
          <>
            <SwitchRow
              label={he.settings.spotBooked}
              help={he.settings.spotBookedHelp}
              checked={settings.spot_booked}
              disabled={busy}
              onChange={(value) => update({ spot_booked: value })}
            />
            <SwitchRow
              label={he.settings.spotVacated}
              help={he.settings.spotVacatedHelp}
              checked={settings.spot_vacated}
              disabled={busy}
              onChange={(value) => update({ spot_vacated: value })}
            />
          </>
        )}
        <SwitchRow
          label={he.settings.guestVacated}
          help={he.settings.guestVacatedHelp}
          checked={settings.guest_vacated}
          disabled={busy}
          onChange={(value) => update({ guest_vacated: value })}
        />
      </Card>

      {ownsSpot && (
        <Card title={he.settings.requests} level={2}>
          <SwitchRow
            label={he.settings.requestsOn}
            help={he.settings.requestsOnHelp}
            checked={settings.requests}
            disabled={busy}
            onChange={(value) => update({ requests: value })}
          />
          {settings.requests && (
            <>
              <RequestHours
                key={`${settings.request_hours_start}-${settings.request_hours_end}`}
                start={settings.request_hours_start}
                end={settings.request_hours_end}
                busy={busy}
                onSave={(start, end) => update({ request_hours_start: start, request_hours_end: end })}
              />
              <SwitchRow
                label={he.requests.mutedToday}
                help={he.requests.mutedTodayHelp}
                checked={settings.requests_muted_today}
                disabled={busy}
                onChange={(value) => update({ requests_muted_today: value })}
              />
            </>
          )}
        </Card>
      )}

      <Card title={he.settings.theme.title} level={2}>
        <p className="text-[14px] text-muted-foreground">{he.settings.theme.help}</p>
        <ThemePicker />
      </Card>

      <Card title={he.deleteAccount.title} level={2}>
        <DownloadMyData />
        <LogoutEverywhere />
        <DeleteAccount />
      </Card>
    </>
  );
}

/** The hours requests may arrive, local time (design 7.9 item 3). Saved together. */
function RequestHours({
  start,
  end,
  busy,
  onSave,
}: {
  start: string;
  end: string;
  busy: boolean;
  onSave: (start: string, end: string) => void;
}) {
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(end);
  const valid = isLocalTime(from) && isLocalTime(to) && from < to;
  const changed = from !== start || to !== end;
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[15px] font-bold">{he.settings.requestHours}</p>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={he.settings.requestHoursFrom}
          type="time"
          step={600}
          required
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <Field
          label={he.settings.requestHoursTo}
          type="time"
          step={600}
          required
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <p className="text-[13px] text-muted-foreground">
        {valid ? he.settings.requestHoursHelp : he.settings.requestHoursOrder}
      </p>
      {changed && (
        <Button variant="surface" disabled={busy || !valid} onClick={() => onSave(from, to)} needsNetwork>
          {he.settings.requestHoursSave}
        </Button>
      )}
    </div>
  );
}

type SectionProps = {
  settings: Settings;
  onChange: (settings: Settings) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
};

function PushSection({ settings, onChange, busy, setBusy }: SectionProps) {
  const me = useCurrentMe();
  const support = usePushSupport();
  // Whether this phone is subscribed. Checked once; the buttons below keep it current.
  const [subscribed, setSubscribed] = useState<boolean | null>(null);

  const userId = me.user_id;
  useEffect(() => {
    subscribedFor(userId).then(setSubscribed);
  }, [userId]);

  async function enable() {
    if (!settings.vapid_public_key) return;
    setBusy(true);
    // Straight from the tap: the permission prompt needs it.
    const answer = await enablePush(settings.vapid_public_key, me.user_id);
    setBusy(false);
    if (answer.ok) {
      onChange(answer.data);
      setSubscribed(true);
      toast(he.settings.push.enabled);
    } else if (answer.code === "DENIED") {
      toast(he.settings.push.denied, { tone: "error" });
    } else if (answer.code === "PUSH_FAILED") {
      toast(he.settings.push.failed, { tone: "error" });
    } else {
      toast(messageFor(answer.code), { tone: "error" });
    }
  }

  async function disable() {
    setBusy(true);
    const answer = await disablePush();
    setBusy(false);
    setSubscribed(false);
    if (answer?.ok) onChange(answer.data);
    toast(he.settings.push.disabled);
  }

  let body: React.ReactNode;
  if (!settings.push_available || !settings.vapid_public_key) {
    body = <p className="text-[14px] text-muted-foreground">{he.settings.unavailable}</p>;
  } else if (support === null || subscribed === null) {
    body = null;
  } else if (subscribed) {
    body = (
      <>
        <Status>{he.settings.push.on}</Status>
        <Button variant="surface" disabled={busy} onClick={disable} needsNetwork>
          {he.settings.push.disable}
        </Button>
      </>
    );
  } else if (support === "install-first") {
    body = (
      <Notice>
        <p>{he.settings.push.installTitle}</p>
        <ol className="mt-1 list-decimal ps-5 font-normal">
          {he.settings.push.installSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </Notice>
    );
  } else if (support === "unsupported") {
    body = <p className="text-[14px] text-muted-foreground">{he.settings.push.unsupported}</p>;
  } else if (support === "denied") {
    body = <Notice tone="error">{he.settings.push.denied}</Notice>;
  } else {
    body = (
      <Button disabled={busy} onClick={enable} needsNetwork>
        <BellRingIcon strokeWidth={2.6} aria-hidden />
        {he.settings.push.enable}
      </Button>
    );
  }

  return (
    <section className="flex flex-col gap-2" aria-label={he.settings.push.title}>
      <h3 className="text-[16px] font-bold">{he.settings.push.title}</h3>
      {body}
      {settings.push_devices > 0 && (
        <p className="text-[13px] text-muted-foreground">{he.settings.push.devices(settings.push_devices)}</p>
      )}
    </section>
  );
}

function TelegramSection({ settings, onChange, reload, busy, setBusy }: SectionProps & { reload: () => void }) {
  const [link, setLink] = useState<string | null>(null);
  const waiting = link !== null && !settings.telegram_connected;

  // Back from Telegram: see whether the bot linked this account.
  useEffect(() => {
    if (!waiting) return;
    const check = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [waiting, reload]);

  async function connect() {
    setBusy(true);
    const answer = await run(api.POST("/api/profile/telegram"));
    setBusy(false);
    if (answer.ok) setLink(answer.data.link);
    else toast(messageFor(answer.code), { tone: "error" });
  }

  async function disconnect() {
    setBusy(true);
    const answer = await run(api.DELETE("/api/profile/telegram"));
    setBusy(false);
    if (answer.ok) {
      onChange(answer.data);
      setLink(null);
      toast(he.settings.telegram.disconnected);
    } else toast(messageFor(answer.code), { tone: "error" });
  }

  let body: React.ReactNode;
  if (settings.telegram_connected) {
    body = (
      <>
        <Status>{he.settings.telegram.connected}</Status>
        <Button variant="surface" disabled={busy} onClick={disconnect} needsNetwork>
          {he.settings.telegram.disconnect}
        </Button>
      </>
    );
  } else if (!settings.telegram_available) {
    body = <p className="text-[14px] text-muted-foreground">{he.settings.unavailable}</p>;
  } else if (waiting) {
    body = (
      <>
        <Button asChild>
          <a href={link} target="_blank" rel="noopener noreferrer">
            <ExternalLinkIcon strokeWidth={2.6} aria-hidden />
            {he.settings.telegram.open}
          </a>
        </Button>
        <p className="text-[13px] text-muted-foreground">{he.settings.telegram.openHelp}</p>
      </>
    );
  } else {
    body = (
      <Button variant="surface" disabled={busy} onClick={connect} needsNetwork>
        <SendIcon strokeWidth={2.6} aria-hidden />
        {he.settings.telegram.connect}
      </Button>
    );
  }

  return (
    <section className="flex flex-col gap-2" aria-label={he.settings.telegram.title}>
      <h3 className="text-[16px] font-bold">{he.settings.telegram.title}</h3>
      {body}
    </section>
  );
}

function Status({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-[15px] font-semibold">
      <span aria-hidden className="size-3 rounded-full border-2 border-ink bg-free" />
      {children}
    </p>
  );
}
