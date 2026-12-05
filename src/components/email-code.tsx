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
import { useState } from "react";

import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { nextPathAfterAuth } from "@/lib/continue";
import { setSession } from "@/lib/session";
import { he } from "@/strings/he";

/**
 * Which email the code came from. "email" covers the login link, which Supabase
 * sends as a magic link or, to an unconfirmed account, as a signup confirmation.
 */
export type EmailCodeType = "signup" | "email" | "recovery";

/** Supabase's email codes are 6 to 10 digits (the project's setting). */
const MIN_DIGITS = 6;
const MAX_DIGITS = 10;

/**
 * The code from an auth email, typed instead of opening the link (CR-1). On
 * iPhone the link opens in Safari, which doesn't share storage with the
 * home-screen app, so there the code is the only way in.
 */
export function EmailCodeForm({ email, type }: { email: string; type: EmailCodeType }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await run(api.POST("/api/auth/verify", { body: { type, email, code } }));
    if (!result.ok) {
      setBusy(false);
      setError(result.code === "INVALID_LINK" ? he.emailCode.invalid : messageFor(result.code));
      return;
    }
    setSession(result.data);
    router.replace(type === "recovery" ? "/reset-password" : await nextPathAfterAuth());
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <Field
        label={he.fields.emailCode}
        hint={he.emailCode.hint}
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, MAX_DIGITS))}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        dir="ltr"
        required
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" size="lg" disabled={busy || code.length < MIN_DIGITS}>
        {he.emailCode.submit}
      </Button>
    </form>
  );
}
