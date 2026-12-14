// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { MailIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Field } from "@/components/field";
import { useFreshCode } from "@/components/fresh-code";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { dayLabel } from "@/lib/bookings";
import { changeEmail } from "@/lib/me";
import { formatTime, localDate } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

type Me = Schemas["MeOut"];

const CODE_DIGITS = 6;
const digits = (value: string) => value.replace(/\D/g, "").slice(0, CODE_DIGITS);

/** When the account's email can change again, as "מחר בשעה 14:30". */
export function unlockLabel(until: string, now: Date): string {
  return he.emailChange.when(dayLabel(localDate(until), localDate(now)), formatTime(until));
}

/**
 * The account's email, and "החלפת כתובת המייל" (open issue 30): a code to the
 * current address and one to the new address. The change ends every session, so
 * the person then logs in again with the new address. It can't change again for 7
 * days; until then the button is off and the screen says when.
 */
export function EmailChange({ me }: { me: Me }) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const until = me.email_change_locked_until;
  const locked = until !== null && new Date(until) > now;
  return (
    <section className="flex flex-col gap-2" aria-label={he.emailChange.button}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-[15px]">
        <dt className="font-semibold">{he.emailChange.label}</dt>
        <dd className="min-w-0 break-all">
          <bdi dir="ltr">{me.email}</bdi>
        </dd>
      </dl>
      {locked && (
        <p className="text-[13px] text-muted-foreground">{he.emailChange.lockedUntil(unlockLabel(until, now))}</p>
      )}
      <Button variant="surface" disabled={locked} onClick={() => setOpen(true)} needsNetwork>
        <MailIcon strokeWidth={2.6} aria-hidden />
        {he.emailChange.button}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>{open && <EmailChangeForm current={me.email} onCancel={() => setOpen(false)} />}</SheetContent>
      </Sheet>
    </section>
  );
}

function EmailChangeForm({ current, onCancel }: { current: string; onCancel: () => void }) {
  const router = useRouter();
  const { withFreshCode, sheet: freshCodeSheet } = useFreshCode();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [oldCode, setOldCode] = useState("");
  const [newCode, setNewCode] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCodes(event?: React.FormEvent) {
    event?.preventDefault();
    const address = (sentTo ?? email).trim();
    const same = address.toLowerCase() === current.toLowerCase();
    const bad = !address ? he.common.required : same ? he.errors.SAME_EMAIL : null;
    setEmailError(bad);
    setError(null);
    if (bad) return;
    setBusy(true);
    const answer = await run(api.POST("/api/me/email/codes", { body: { email: address } }));
    setBusy(false);
    if (!answer.ok) {
      if (answer.code === "INVALID_EMAIL" || answer.code === "SAME_EMAIL") return setEmailError(messageFor(answer.code));
      return setError(messageFor(answer.code));
    }
    setSentTo(address);
    setOldCode("");
    setNewCode("");
    toast(he.emailChange.codesSent);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!sentTo) return;
    if (oldCode.length !== CODE_DIGITS || newCode.length !== CODE_DIGITS) return setError(he.common.required);
    setBusy(true);
    setError(null);
    const body = { email: sentTo, old_code: oldCode, new_code: newCode };
    // An admin's change needs a code from the authenticator from the last 5 minutes.
    const answer = await changeEmail(() => withFreshCode(() => run(api.POST("/api/me/email", { body }))));
    if (!answer.ok) {
      setBusy(false);
      return setError(answer.code === "INVALID_LINK" ? he.emailChange.wrongCodes : messageFor(answer.code));
    }
    toast(he.emailChange.done);
    router.replace("/login");
  }

  if (!sentTo) {
    return (
      <form onSubmit={sendCodes} className="flex flex-col gap-4" noValidate>
        <SheetHeader>
          <SheetTitle>{he.emailChange.title}</SheetTitle>
          <SheetDescription>{he.emailChange.noAccess}</SheetDescription>
        </SheetHeader>
        <Field
          label={he.emailChange.newEmail}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={emailError}
          type="email"
          inputMode="email"
          autoComplete="off"
          dir="ltr"
          maxLength={254}
          markRequired
        />
        <ChangeEffects />
        {error && <Notice tone="error">{error}</Notice>}
        <SheetFooter>
          <Button type="submit" size="lg" disabled={busy}>
            {he.emailChange.sendCodes}
          </Button>
          <Button type="button" variant="surface" disabled={busy} onClick={onCancel}>
            {he.common.cancel}
          </Button>
        </SheetFooter>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <SheetHeader>
        <SheetTitle>{he.emailChange.title}</SheetTitle>
        <SheetDescription>{he.emailChange.codesSent}</SheetDescription>
      </SheetHeader>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[15px]">
        <dt className="font-semibold">{he.emailChange.currentAddress}</dt>
        <dd className="min-w-0 break-all">
          <bdi dir="ltr">{current}</bdi>
        </dd>
        <dt className="font-semibold">{he.emailChange.newEmail}</dt>
        <dd className="min-w-0 break-all">
          <bdi dir="ltr">{sentTo}</bdi>
        </dd>
      </dl>
      <Field
        label={he.emailChange.oldCode}
        value={oldCode}
        onChange={(event) => setOldCode(digits(event.target.value))}
        inputMode="numeric"
        autoComplete="off"
        dir="ltr"
        markRequired
      />
      <Field
        label={he.emailChange.newCode}
        value={newCode}
        onChange={(event) => setNewCode(digits(event.target.value))}
        inputMode="numeric"
        autoComplete="off"
        dir="ltr"
        markRequired
      />
      <ChangeEffects />
      {error && <Notice tone="error">{error}</Notice>}
      <SheetFooter>
        <Button type="submit" size="lg" disabled={busy}>
          {he.emailChange.submit}
        </Button>
        <Button type="button" variant="surface" disabled={busy} onClick={() => sendCodes()}>
          {he.emailChange.resend}
        </Button>
      </SheetFooter>
      {freshCodeSheet}
    </form>
  );
}

/** What changing the address does, said before it happens (open issue 30). */
export function ChangeEffects() {
  return (
    <div className="flex flex-col gap-1 text-[15px]">
      <p className="font-semibold">{he.emailChange.before}</p>
      <ul className="list-disc ps-5">
        {he.emailChange.effects.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}
