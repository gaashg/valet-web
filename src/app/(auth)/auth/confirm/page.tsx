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
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { nextPathAfterAuth } from "@/lib/continue";
import { setSession } from "@/lib/session";
import { he } from "@/strings/he";

const LINK_TYPES = ["signup", "magiclink", "recovery", "email"] as const;
type LinkType = (typeof LINK_TYPES)[number];

type Outcome = { path: string } | { error: string };

async function verifyLink(): Promise<Outcome> {
  const params = new URLSearchParams(window.location.search);
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as LinkType | null;
  window.history.replaceState(null, "", "/auth/confirm");
  if (!tokenHash || !type || !LINK_TYPES.includes(type)) return { error: he.confirm.invalid };
  const result = await run(api.POST("/api/auth/verify", { body: { type, token_hash: tokenHash } }));
  if (!result.ok) return { error: result.code === "INVALID_LINK" ? he.confirm.invalid : messageFor(result.code) };
  setSession(result.data);
  return { path: type === "recovery" ? "/reset-password" : await nextPathAfterAuth() };
}

// Every email link lands here: /auth/confirm?token_hash=...&type=...
// The token is used once, then removed from the address bar.
export default function ConfirmPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // Strict mode runs effects twice; a link works once.
    started.current = true;
    verifyLink().then((outcome) => {
      if ("path" in outcome) router.replace(outcome.path);
      else setError(outcome.error);
    });
  }, [router]);

  return (
    <AuthScreen title={error ? he.confirm.invalid : he.confirm.checking}>
      {error ? (
        <>
          {error !== he.confirm.invalid && <Notice tone="error">{error}</Notice>}
          <Button asChild size="lg">
            <Link href="/login">{he.confirm.toLogin}</Link>
          </Button>
        </>
      ) : (
        <div aria-busy="true" className="h-2 animate-pulse rounded-full bg-road" />
      )}
    </AuthScreen>
  );
}
