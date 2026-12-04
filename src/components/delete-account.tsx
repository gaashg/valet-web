// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfirmSheet } from "@/components/confirm-sheet";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { messageFor } from "@/lib/api/messages";
import { deleteAccount } from "@/lib/me";
import { he } from "@/strings/he";

/** "Delete my account" with what it does, and a confirm sheet (design 6.6 item 3). */
export function DeleteAccount() {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    const answer = await deleteAccount();
    if (!answer.ok) {
      setBusy(false);
      setAsking(false);
      toast(messageFor(answer.code), { tone: "error" });
      return;
    }
    toast(he.deleteAccount.done);
    router.replace("/welcome");
  }

  return (
    <section className="flex flex-col gap-2" aria-label={he.deleteAccount.title}>
      <p className="text-[13px] text-muted-foreground">{he.deleteAccount.help}</p>
      <Button variant="surface" disabled={busy} onClick={() => setAsking(true)}>
        <Trash2Icon strokeWidth={2.6} aria-hidden />
        {he.deleteAccount.button}
      </Button>
      <ConfirmSheet
        question={asking ? he.deleteAccount.question : null}
        confirmLabel={he.deleteAccount.confirm}
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}
