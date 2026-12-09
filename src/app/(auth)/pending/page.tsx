// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { HourglassIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { DeleteAccount } from "@/components/delete-account";
import { LogoutButton } from "@/components/logout-button";
import { MyDetails } from "@/components/my-details";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { pathFor } from "@/lib/flow";
import { useMeOrLogin } from "@/lib/guards";
import { getInviteToken } from "@/lib/invite";
import { he } from "@/strings/he";

// Screen 3: waiting for the building committee to approve.
export default function PendingPage() {
  const router = useRouter();
  const me = useMeOrLogin();
  const checking = useRef(false);

  useEffect(() => {
    if (me.status !== "ready") return;
    const target = pathFor(me.me, getInviteToken() !== null);
    if (target !== "/pending") router.replace(target);
    else if (checking.current) toast(he.pending.stillPending);
    checking.current = false;
  }, [me, router]);

  if (me.status === "error") return <ErrorState code={me.code} onRetry={me.reload} />;
  if (me.status !== "ready") return <ScreenSkeleton />;

  const buildings = me.me.memberships.filter((m) => m.status === "pending").map((m) => m.building_name);

  return (
    <AuthScreen title={he.pending.title}>
      <div className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-ink bg-primary">
          <HourglassIcon className="size-6" strokeWidth={2.6} aria-hidden />
        </span>
        <p className="text-[20px] leading-snug font-semibold">{he.pending.body}</p>
      </div>
      {buildings.map((name) => (
        <p key={name} className="text-[15px] text-muted-foreground">
          {he.pending.building(name)}
        </p>
      ))}
      <Button
        size="lg"
        onClick={() => {
          checking.current = true;
          me.reload();
        }}
      >
        {he.pending.refresh}
      </Button>
      <section className="flex flex-col gap-2" aria-labelledby="details-title">
        <h2 id="details-title" className="text-[17px] font-bold">
          {he.details.title}
        </h2>
        <MyDetails me={me.me} />
      </section>
      <LogoutButton />
      <DeleteAccount />
    </AuthScreen>
  );
}
