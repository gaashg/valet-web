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

import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { he } from "@/strings/he";

/**
 * A yes/no question in a bottom sheet, for actions that are hard to undo. When
 * `onConfirm` gives back a message, the action failed: the sheet stays open and
 * shows it, rather than a toast that goes away (CR-22).
 */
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
  /** The action. A string it returns (or resolves to) is why it failed. */
  onConfirm: () => unknown;
  onCancel: () => void;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  // A new question starts clean.
  const [asked, setAsked] = useState(question);
  if (question !== asked) {
    setAsked(question);
    setFailed(null);
  }

  async function confirm() {
    setFailed(null);
    const outcome = await onConfirm();
    if (typeof outcome === "string") setFailed(outcome);
  }

  function cancel() {
    setFailed(null);
    onCancel();
  }

  return (
    <Sheet open={question !== null} onOpenChange={(open) => !open && cancel()}>
      <SheetContent aria-describedby={undefined}>
        <SheetHeader>
          <SheetTitle className="text-[19px] leading-snug">{question}</SheetTitle>
        </SheetHeader>
        {failed && <Notice tone="error">{failed}</Notice>}
        <SheetFooter>
          <Button variant={confirmVariant} size="lg" onClick={confirm} disabled={busy} needsNetwork>
            {confirmLabel}
          </Button>
          <Button variant="surface" onClick={cancel} disabled={busy}>
            {he.common.cancel}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
