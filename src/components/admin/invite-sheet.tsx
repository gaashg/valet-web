// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { CopyIcon, MessageCircleIcon, Share2Icon } from "lucide-react";
import { useState } from "react";

import { ChipRadioGroup, ChoiceChip } from "@/components/choice-chip";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { type InviteSpot, pickForReplace, whatsappLink } from "@/lib/admin";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { he } from "@/strings/he";

type Kind = Schemas["InviteKind"];
type Created = Schemas["InviteCreatedOut"];

/**
 * Invite a resident (design 7.2): a one-time link, sent by email or shared
 * from the phone (WhatsApp, the share menu, or copy). The link is shown
 * only once, because the server keeps only its hash.
 */
export function InviteSheet({
  open,
  onOpenChange,
  buildingName,
  buildingSpots,
  maxSpots,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  buildingName: string;
  /** The active spots, in display order. */
  buildingSpots: InviteSpot[];
  /** The building's "spots in one invite" setting (the owner, 2026-12-14). */
  maxSpots: number;
}) {
  const [kind, setKind] = useState<Kind>("add");
  const [spots, setSpots] = useState<string[]>([]);
  // A pick past the limit was refused: the limit shows in red until the next change.
  const [tooMany, setTooMany] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  // The link is shown once (CR-16): until it was sent, shared or copied, leaving it
  // asks first, and a tap outside or Escape doesn't close the sheet.
  const [passedOn, setPassedOn] = useState(false);
  const [leaving, setLeaving] = useState<"close" | "another" | null>(null);

  function reset() {
    setKind("add");
    setSpots([]);
    setTooMany(false);
    setEmail("");
    setError(null);
    setCreated(null);
    setPassedOn(false);
    setLeaving(null);
  }

  function leave(how: "close" | "another") {
    reset();
    if (how === "close") onOpenChange(false);
  }

  function askToLeave(how: "close" | "another") {
    if (created && !passedOn && !created.emailed) setLeaving(how);
    else leave(how);
  }

  function toggle(number: string) {
    const next = spots.includes(number)
      ? spots.filter((n) => n !== number)
      : kind === "replace"
        ? pickForReplace(spots, number, buildingSpots)
        : [...spots, number];
    const refused = next.length > maxSpots;
    setTooMany(refused);
    if (!refused) setSpots(next);
  }

  function chooseKind(next: Kind) {
    setKind(next);
    // Past the limit, the holders' other spots are left unpicked, and the limit says why.
    const picked =
      next === "replace" ? spots.reduce((all, number) => pickForReplace(all, number, buildingSpots), spots) : spots;
    setTooMany(picked.length > maxSpots);
    if (picked.length <= maxSpots) setSpots(picked);
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await run(
      api.POST("/api/admin/invites", { body: { kind, spots, email: email.trim() || null } }),
    );
    setBusy(false);
    if (result.ok) setCreated(result.data);
    else setError(messageFor(result.code));
  }

  const message = created ? he.admin.invite.message(buildingName, created.link) : "";

  async function share() {
    try {
      await navigator.share({ text: message });
      setPassedOn(true);
    } catch {
      // Closed without sharing.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(created?.link ?? "");
      setPassedOn(true);
      toast(he.admin.invite.copied);
    } catch {
      toast(he.common.genericError, { tone: "error" });
    }
  }

  return (
    <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : askToLeave("close"))}>
      <SheetContent
        onInteractOutside={(event) => {
          if (created) event.preventDefault();
        }}
        onEscapeKeyDown={(event) => {
          if (created) event.preventDefault();
        }}
      >
        <SheetHeader>
          <SheetTitle>{created ? he.admin.invite.linkTitle : he.admin.invite.title}</SheetTitle>
          {created && <SheetDescription>{he.admin.invite.linkOnce}</SheetDescription>}
        </SheetHeader>

        {created ? (
          <div className="flex flex-col gap-3">
            {email.trim() && (
              <Notice tone={created.emailed ? "success" : "error"}>
                {created.emailed ? he.admin.invite.emailed : he.admin.invite.notEmailed}
              </Notice>
            )}
            <p dir="ltr" className="rounded-small border-ink bg-chip p-3 font-mono text-[13px] break-all select-all">
              {created.link}
            </p>
            <Button asChild variant="free" size="lg">
              <a href={whatsappLink(message)} target="_blank" rel="noopener noreferrer" onClick={() => setPassedOn(true)}>
                <MessageCircleIcon strokeWidth={2.6} aria-hidden />
                {he.admin.invite.whatsapp}
              </a>
            </Button>
            <div className="grid grid-cols-2 gap-3">
              {typeof navigator !== "undefined" && "share" in navigator && (
                <Button variant="surface" onClick={share}>
                  <Share2Icon strokeWidth={2.6} aria-hidden />
                  {he.admin.invite.share}
                </Button>
              )}
              <Button variant="surface" onClick={copy}>
                <CopyIcon strokeWidth={2.6} aria-hidden />
                {he.admin.invite.copy}
              </Button>
            </div>
            {leaving ? (
              <Notice tone="error">
                <p>{he.admin.invite.leaveQuestion}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="urgent" onClick={() => leave(leaving)}>
                    {leaving === "close" ? he.admin.invite.leaveClose : he.admin.invite.another}
                  </Button>
                  <Button variant="surface" onClick={() => setLeaving(null)}>
                    {he.admin.invite.stay}
                  </Button>
                </div>
              </Notice>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Button variant="surface" onClick={() => askToLeave("another")}>
                  {he.admin.invite.another}
                </Button>
                <Button onClick={() => askToLeave("close")}>{he.admin.invite.finished}</Button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={create} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-2">
              <ChipRadioGroup
                label={he.admin.invite.kind}
                options={[
                  { value: "add", label: he.admin.invite.kindAdd },
                  { value: "replace", label: he.admin.invite.kindReplace },
                ]}
                value={kind}
                onChange={chooseKind}
              />
              <p className="text-[13px] text-muted-foreground">
                {kind === "add" ? he.admin.invite.kindAddHint : he.admin.invite.kindReplaceHint}
              </p>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-[15px] font-semibold">{he.admin.invite.spots}</legend>
              {buildingSpots.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">{he.admin.invite.noSpots}</p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {buildingSpots.map(({ number }) => (
                      <ChoiceChip key={number} selected={spots.includes(number)} onToggle={() => toggle(number)}>
                        {number}
                      </ChoiceChip>
                    ))}
                  </div>
                  <p className="text-[13px] text-muted-foreground">
                    {he.admin.invite.spotsLimit(maxSpots)}{" "}
                    {kind === "replace" ? he.admin.invite.replaceSpotsHint : he.admin.invite.spotsHint}
                  </p>
                  {/* Always there, so the refusal is spoken when it appears. */}
                  <p role="status" className="text-[13px] font-semibold text-danger empty:hidden">
                    {tooMany ? he.admin.invite.spotsTooMany(maxSpots) : ""}
                  </p>
                </>
              )}
            </fieldset>
            <Field
              label={he.admin.invite.email}
              hint={he.admin.invite.emailHint}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="off"
              inputMode="email"
              dir="ltr"
            />
            {error && <Notice tone="error">{error}</Notice>}
            <Button type="submit" size="lg" disabled={busy || (kind === "replace" && spots.length === 0)}>
              {he.admin.invite.create}
            </Button>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
