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

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { whatsappLink } from "@/lib/admin";
import { type Schemas } from "@/lib/api/client";
import { dayLabel } from "@/lib/bookings";
import { formatTime, localDate } from "@/lib/time";
import { useNow } from "@/lib/use-now";
import { he } from "@/strings/he";

type EmailLink = Schemas["EmailLinkOut"];

/**
 * The one-time link for a resident who lost access to their email (open issue 30),
 * shown once, to pass on from the phone. Like an invite, it goes by WhatsApp, the
 * share menu or a copy: the resident's email is the one thing that can't reach them.
 */
export function EmailLinkSheet({ link, onClose }: { link: EmailLink | null; onClose: () => void }) {
  const now = useNow();
  const message = link ? he.admin.members.emailLink.message(link.url) : "";
  const until = link
    ? he.emailChange.when(dayLabel(localDate(link.expires_at), localDate(now)), formatTime(link.expires_at))
    : "";

  async function share() {
    try {
      await navigator.share({ text: message });
    } catch {
      // Closed without sharing.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link?.url ?? "");
      toast(he.admin.invite.copied);
    } catch {
      toast(he.common.genericError, { tone: "error" });
    }
  }

  return (
    <Sheet open={link !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{he.admin.members.emailLink.title}</SheetTitle>
          <SheetDescription>{he.admin.members.emailLink.once(until)}</SheetDescription>
        </SheetHeader>
        {link && (
          <div className="flex flex-col gap-3">
            <p dir="ltr" className="rounded-small border-ink bg-chip p-3 font-mono text-[13px] break-all select-all">
              {link.url}
            </p>
            <Button asChild variant="free" size="lg">
              <a href={whatsappLink(message)} target="_blank" rel="noopener noreferrer">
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
          </div>
        )}
        <SheetFooter>
          <Button onClick={onClose}>{he.admin.members.emailLink.finished}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
