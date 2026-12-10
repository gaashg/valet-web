// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { ShieldCheckIcon } from "lucide-react";
import { useState } from "react";

import { Field } from "@/components/field";
import { LogoutButton } from "@/components/logout-button";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { getSession, setSession } from "@/lib/session";
import { he } from "@/strings/he";

type Enrollment = Schemas["MfaEnrollOut"];

/**
 * Admin screens need a two-factor session (design 6.2). With a factor
 * already set up, ask for a code; otherwise set one up first, then ask for
 * its first code. `onVerified` reloads /api/me, which then reports aal2.
 */
export function MfaGate({ onVerified, why = he.mfa.why }: { onVerified: () => void; why?: string }) {
  const knownFactor = getSession()?.mfa_factor_id ?? null;
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsRelogin, setNeedsRelogin] = useState(false);
  const factorId = knownFactor ?? enrollment?.factor_id ?? null;

  async function enroll() {
    setBusy(true);
    setError(null);
    const result = await run(api.POST("/api/auth/mfa/enroll"));
    setBusy(false);
    if (result.ok) setEnrollment(result.data);
    else if (result.code === "MFA_REQUIRED") setNeedsRelogin(true);
    else setError(messageFor(result.code));
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    if (!factorId) return;
    setBusy(true);
    setError(null);
    const result = await run(api.POST("/api/auth/mfa/verify", { body: { factor_id: factorId, code: code.trim() } }));
    if (result.ok) {
      setSession(result.data);
      onVerified();
      return;
    }
    setBusy(false);
    setError(messageFor(result.code));
  }

  return (
    <section className="flex flex-col gap-4 rounded-card border-ink bg-surface p-5 shadow-hard-lg">
      <div className="flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-full border-ink bg-chip">
          <ShieldCheckIcon className="size-6" strokeWidth={2.4} aria-hidden />
        </span>
        <h2 className="text-[21px] font-bold">{he.mfa.title}</h2>
      </div>
      <p className="text-[15px]">{why}</p>

      {needsRelogin ? (
        <>
          <Notice>{he.mfa.relogin}</Notice>
          <LogoutButton />
        </>
      ) : !factorId ? (
        <>
          {error && <Notice tone="error">{error}</Notice>}
          <Button size="lg" onClick={enroll} disabled={busy} needsNetwork>
            {he.mfa.start}
          </Button>
        </>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-4" noValidate>
          {enrollment && (
            <>
              <p className="text-[15px]">{he.mfa.scan}</p>
              {/* A data: URI from the API; next/image adds nothing here. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={enrollment.qr_code}
                alt={he.mfa.qrAlt}
                className="mx-auto size-48 rounded-small border-ink bg-white p-2"
              />
              <p className="text-[13px] text-muted-foreground">
                {he.mfa.secret}{" "}
                <bdi dir="ltr" className="font-mono break-all select-all">
                  {enrollment.secret}
                </bdi>
              </p>
            </>
          )}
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
          <Button type="submit" size="lg" disabled={busy || code.trim().length < 6}>
            {he.mfa.verify}
          </Button>
        </form>
      )}
    </section>
  );
}
