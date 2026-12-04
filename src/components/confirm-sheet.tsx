// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { he } from "@/strings/he";

/** A yes/no question in a bottom sheet, for actions that are hard to undo. */
export function ConfirmSheet({
  question,
  confirmLabel = he.common.confirm,
  confirmVariant = "urgent",
  busy = false,
  onConfirm,
  onCancel,
}: {
  question: string | null;
  confirmLabel?: string;
  confirmVariant?: "urgent" | "primary" | "free";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Sheet open={question !== null} onOpenChange={(open) => !open && onCancel()}>
      <SheetContent aria-describedby={undefined}>
        <SheetHeader>
          <SheetTitle className="text-[19px] leading-snug">{question}</SheetTitle>
        </SheetHeader>
        <SheetFooter>
          <Button variant={confirmVariant} size="lg" onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </Button>
          <Button variant="surface" onClick={onCancel} disabled={busy}>
            {he.common.cancel}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
