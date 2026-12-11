// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { DownloadIcon, PencilIcon } from "lucide-react";
import { useState } from "react";

import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { isPhone } from "@/lib/flow";
import { reloadMe } from "@/lib/me-reload";
import { localDate } from "@/lib/time";
import { he } from "@/strings/he";

type Me = Schemas["MeOut"];

/**
 * The name and phone, with "עריכת הפרטים" (design 12.1 screens 3 and 14, DR-12, web
 * CR-33 row 7). Bookers and owners see the phone on a shared booking, so a stale one
 * sends their calls to someone else. The screen gives it its heading and region.
 */
export function MyDetails({ me }: { me: Me }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[15px]">
        <dt className="font-semibold">{he.details.name}</dt>
        <dd>{me.full_name ?? he.details.none}</dd>
        <dt className="font-semibold">{he.details.phone}</dt>
        <dd>{me.phone ? <bdi dir="ltr">{me.phone}</bdi> : he.details.none}</dd>
      </dl>
      <Button variant="surface" onClick={() => setEditing(true)} needsNetwork>
        <PencilIcon strokeWidth={2.6} aria-hidden />
        {he.details.edit}
      </Button>
      <Sheet open={editing} onOpenChange={setEditing}>
        <SheetContent>{editing && <DetailsForm me={me} onDone={() => setEditing(false)} />}</SheetContent>
      </Sheet>
    </div>
  );
}

function DetailsForm({ me, onDone }: { me: Me; onDone: () => void }) {
  const [fullName, setFullName] = useState(me.full_name ?? "");
  const [phone, setPhone] = useState(me.phone ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const name = fullName.trim();
    const number = phone.trim();
    const badName = name.length < 2 ? he.common.required : null;
    const badPhone = !number ? he.common.required : !isPhone(number) ? he.signup.invalidPhone : null;
    setNameError(badName);
    setPhoneError(badPhone);
    setError(null);
    if (badName || badPhone) return;

    // Only what changed: an unchanged name doesn't tell the admins again.
    const body: Schemas["ProfileIn"] = {};
    if (name !== me.full_name) body.full_name = name;
    if (number !== me.phone) body.phone = number;
    if (Object.keys(body).length === 0) return onDone();

    setBusy(true);
    const answer = await run(api.PATCH("/api/me", { body }));
    setBusy(false);
    if (!answer.ok) return setError(messageFor(answer.code));
    toast(he.details.saved);
    reloadMe();
    onDone();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <SheetHeader>
        <SheetTitle>{he.details.edit}</SheetTitle>
        <SheetDescription>{he.details.editHelp}</SheetDescription>
      </SheetHeader>
      <Field
        label={he.fields.fullName}
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
        error={nameError}
        autoComplete="name"
        maxLength={100}
        markRequired
      />
      <Field
        label={he.fields.phone}
        hint={he.signup.phoneHint}
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        error={phoneError}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        dir="ltr"
        maxLength={30}
        markRequired
      />
      {error && <Notice tone="error">{error}</Notice>}
      <SheetFooter>
        <Button type="submit" size="lg" disabled={busy}>
          {he.common.save}
        </Button>
        <Button type="button" variant="surface" disabled={busy} onClick={onDone}>
          {he.common.cancel}
        </Button>
      </SheetFooter>
    </form>
  );
}

/** "הורדת המידע שלי" (design 6.6, DR-12): everything kept about the account, as one JSON file. */
export function DownloadMyData() {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    const answer = await run(api.GET("/api/me/export"));
    setBusy(false);
    if (!answer.ok) return toast(messageFor(answer.code), { tone: "error" });
    const file = new Blob([JSON.stringify(answer.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = he.details.fileName(localDate(new Date()));
    document.body.append(link);
    link.click();
    link.remove();
    // The click starts the download at once; the URL can go after it.
    setTimeout(() => URL.revokeObjectURL(url), 0);
    toast(he.details.downloaded);
  }

  return (
    <section className="flex flex-col gap-2" aria-label={he.details.download}>
      <p className="text-[13px] text-muted-foreground">{he.details.downloadHelp}</p>
      <Button variant="surface" disabled={busy} onClick={download} needsNetwork>
        <DownloadIcon strokeWidth={2.6} aria-hidden />
        {he.details.download}
      </Button>
    </section>
  );
}
