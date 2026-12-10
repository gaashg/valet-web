// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useCallback, useState } from "react";

import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api, run, type ApiResult } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { retryWithFreshCode } from "@/lib/fresh-code";
import { getSession, setSession } from "@/lib/session";
import { he } from "@/strings/he";

/**
 * For the actions that need a two-factor code from the last 5 minutes: a message to the
 * whole building, appointing an admin and removing a resident (open issue 21).
 * `withFreshCode(action)` runs the action; when the server asks for a new code, a sheet
 * asks for one, checks it, and runs the action once more. Cancelled, it gives back the
 * first answer, whose message says a code is needed. Render `sheet` once on the screen.
 */
export function useFreshCode() {
  const [asking, setAsking] = useState<{ done: (verified: boolean) => void } | null>(null);

  const withFreshCode = useCallback(
    <T,>(action: () => Promise<ApiResult<T>>) =>
      retryWithFreshCode(action, async () => {
        const verified = await new Promise<boolean>((done) => setAsking({ done }));
        setAsking(null);
        return verified;
      }),
    [],
  );

  const sheet = <FreshCodeSheet open={asking !== null} onDone={(verified) => asking?.done(verified)} />;
  return { withFreshCode, sheet };
}

function FreshCodeSheet({ open, onDone }: { open: boolean; onDone: (verified: boolean) => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function finish(verified: boolean) {
    setCode("");
    setError(null);
    onDone(verified);
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    const factorId = getSession()?.mfa_factor_id;
    if (!factorId) {
      setError(he.mfa.relogin);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await run(api.POST("/api/auth/mfa/verify", { body: { factor_id: factorId, code: code.trim() } }));
    setBusy(false);
    if (!result.ok) {
      setError(messageFor(result.code));
      return;
    }
    setSession(result.data);
    finish(true);
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && !busy && finish(false)}>
      <SheetContent aria-describedby={undefined}>
        <SheetHeader>
          <SheetTitle className="text-[19px] leading-snug">{he.mfa.fresh.title}</SheetTitle>
        </SheetHeader>
        <form onSubmit={verify} className="flex flex-col gap-4" noValidate>
          <p className="text-[15px]">{he.mfa.fresh.text}</p>
          <Field
            label={he.fields.mfaCode}
            hint={he.mfa.verifyHint}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            dir="ltr"
            required
          />
          {error && <Notice tone="error">{error}</Notice>}
          <SheetFooter>
            <Button type="submit" size="lg" disabled={busy || code.trim().length < 6} needsNetwork>
              {he.mfa.fresh.confirm}
            </Button>
            <Button type="button" variant="surface" onClick={() => finish(false)} disabled={busy}>
              {he.common.cancel}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
