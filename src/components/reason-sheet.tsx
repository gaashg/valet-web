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

import { ChipRadioGroup } from "@/components/choice-chip";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Schemas } from "@/lib/api/client";
import { he } from "@/strings/he";

export type Reason = NonNullable<Schemas["CancelIn"]["reason"]>;
const REASONS: Reason[] = ["owner_needs_spot", "maintenance", "other"];

/**
 * Cancelling someone else's booking needs a reason from a fixed list
 * (design 7.5). The booker sees it; there is no free text.
 */
export function ReasonSheet({
  open,
  title,
  hint,
  busy,
  onChoose,
  onCancel,
}: {
  open: boolean;
  title: string;
  hint: string;
  busy: boolean;
  onChoose: (reason: Reason) => void;
  onCancel: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onCancel()}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{hint}</SheetDescription>
        </SheetHeader>
        {/* Inside the content, so each opening starts with no reason chosen. */}
        <ReasonForm title={title} busy={busy} onChoose={onChoose} onCancel={onCancel} />
      </SheetContent>
    </Sheet>
  );
}

/** The reasons and the confirm button, for a sheet of its own or inside another (the admin's, open issue 22). */
export function ReasonForm({
  title,
  busy,
  onChoose,
  onCancel,
  labels = he.mySpot.reasons,
}: {
  title: string;
  busy: boolean;
  onChoose: (reason: Reason) => void;
  onCancel: () => void;
  /** The owner's words by default ("החנייה נחוצה לי"). */
  labels?: Record<Reason, string>;
}) {
  const [reason, setReason] = useState<Reason | null>(null);
  return (
    <>
      <ChipRadioGroup
        label={title}
        hideLabel
        options={REASONS.map((value) => ({ value, label: labels[value] }))}
        value={reason}
        onChange={setReason}
        className="gap-2.5"
      />
      <SheetFooter>
        <Button variant="urgent" size="lg" disabled={!reason || busy} onClick={() => reason && onChoose(reason)} needsNetwork>
          {he.mySpot.reasonConfirm}
        </Button>
        <Button variant="surface" disabled={busy} onClick={onCancel}>
          {he.common.cancel}
        </Button>
      </SheetFooter>
    </>
  );
}
