// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { DeleteAccount } from "@/components/delete-account";
import { LogoutButton } from "@/components/logout-button";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { pathFor } from "@/lib/flow";
import { useMeOrLogin } from "@/lib/guards";
import { getInviteToken } from "@/lib/invite";
import { he } from "@/strings/he";

// A suspended resident, or one who left: no access to the building.
export default function InactivePage() {
  const router = useRouter();
  const me = useMeOrLogin();

  useEffect(() => {
    if (me.status !== "ready") return;
    const target = pathFor(me.me, getInviteToken() !== null);
    if (target !== "/inactive") router.replace(target);
  }, [me, router]);

  if (me.status === "error") return <ErrorState code={me.code} onRetry={me.reload} />;
  if (me.status !== "ready") return <ScreenSkeleton />;

  const suspended = me.me.memberships.some((m) => m.status === "suspended");
  return (
    <AuthScreen title={he.inactive.title}>
      <Notice tone="info">{suspended ? he.inactive.suspended : he.inactive.left}</Notice>
      <LogoutButton />
      <DeleteAccount />
    </AuthScreen>
  );
}
