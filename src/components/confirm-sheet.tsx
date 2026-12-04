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
