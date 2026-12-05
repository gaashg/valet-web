// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { Notice } from "@/components/notice";
import { ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { clearInviteToken, saveInviteToken, tokenFromHash } from "@/lib/invite";
import { useSession } from "@/lib/session";
import { he } from "@/strings/he";

type State =
  | { status: "loading" }
  | { status: "ready"; preview: Schemas["BuildingPreviewOut"] }
  | { status: "error"; message: string };

async function checkInvite(): Promise<State> {
  const token = tokenFromHash(window.location.hash);
  window.history.replaceState(null, "", "/invite");
  if (!token) return { status: "error", message: he.invite.missing };
  const result = await run(api.POST("/api/invites/check", { body: { token } }));
  if (result.ok) {
    saveInviteToken(token);
    return { status: "ready", preview: result.data };
  }
  clearInviteToken();
  return { status: "error", message: result.code === "INVITE_INVALID" ? he.invite.invalid : messageFor(result.code) };
}

// /invite#<token>. The token is in the fragment, so it never reaches a
// server log (design decision 2026-12-02). It is kept in this browser for
// the signup steps, then removed from the address bar.
export default function InvitePage() {
  const session = useSession();
  const [state, setState] = useState<State>({ status: "loading" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // An unexpected failure must not leave the skeleton up forever (CR-28).
    checkInvite()
      .catch((): State => ({ status: "error", message: he.common.genericError }))
      .then(setState);
  }, []);

  if (state.status === "loading") return <ScreenSkeleton />;

  if (state.status === "error") {
    return (
      <AuthScreen title={he.invite.title}>
        <Notice tone="error">{state.message}</Notice>
        <Button asChild variant="surface" size="lg">
          <Link href="/welcome">{he.common.back}</Link>
        </Button>
      </AuthScreen>
    );
  }

  const { preview } = state;
  return (
    <AuthScreen title={he.invite.title}>
      <p className="text-[20px] font-semibold">{he.invite.body(preview.building_name)}</p>
      <div className="flex flex-col gap-2">
        <p className="text-[15px] font-semibold">{he.invite.spots}</p>
        {preview.spots.length === 0 ? (
          <p className="text-[15px] text-muted-foreground">{he.invite.noSpots}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {preview.spots.map((label) => (
              <li key={label} className="rounded-full border-2 border-ink bg-free px-3 py-1 text-[15px] font-semibold">
                {he.spot(label)}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Button asChild size="lg">
        {session ? (
          <Link href="/signup/details">{he.invite.continueLoggedIn}</Link>
        ) : (
          <Link href="/signup">{he.invite.continue}</Link>
        )}
      </Button>
    </AuthScreen>
  );
}
