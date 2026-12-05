// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { MonitorSmartphoneIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ConfirmSheet } from "@/components/confirm-sheet";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { messageFor } from "@/lib/api/messages";
import { logoutEverywhere } from "@/lib/me";
import { he } from "@/strings/he";

/** "Log out of every device" with a confirm sheet (design 7.4.2, CR-9). */
export function LogoutEverywhere() {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    const answer = await logoutEverywhere();
    if (!answer.ok) {
      // Unlike logging out here, a failed one must not look done: the session stays.
      setBusy(false);
      setAsking(false);
      toast(messageFor(answer.code), { tone: "error" });
      return;
    }
    toast(he.logoutEverywhere.done);
    router.replace("/welcome");
  }

  return (
    <section className="flex flex-col gap-2" aria-label={he.logoutEverywhere.button}>
      <p className="text-[13px] text-muted-foreground">{he.logoutEverywhere.help}</p>
      <Button variant="surface" disabled={busy} onClick={() => setAsking(true)}>
        <MonitorSmartphoneIcon strokeWidth={2.6} aria-hidden />
        {he.logoutEverywhere.button}
      </Button>
      <ConfirmSheet
        question={asking ? he.logoutEverywhere.question : null}
        confirmLabel={he.logoutEverywhere.confirm}
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}
