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
import { useEffect, useState } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { type Consent, ConsentBoxes, consentGiven } from "@/components/consent-boxes";
import { LogoutButton } from "@/components/logout-button";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { pathFor } from "@/lib/flow";
import { useMeOrLogin } from "@/lib/guards";
import { getInviteToken } from "@/lib/invite";
import { PRIVACY_VERSION } from "@/lib/privacy";
import { he } from "@/strings/he";

// Before anything else, for a member who never agreed to the privacy policy (joined
// before DR-16) or agreed to an older version of it. The age is asked only once.
export default function ConsentPage() {
  const router = useRouter();
  const me = useMeOrLogin();
  const [consent, setConsent] = useState<Consent>({ adult: false, policy: false });
  const [missing, setMissing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me.status !== "ready") return;
    const target = pathFor(me.me, getInviteToken() !== null);
    if (target !== "/consent") router.replace(target);
  }, [me, router]);

  if (me.status === "error") return <ErrorState code={me.code} onRetry={me.reload} />;
  if (me.status !== "ready") return <ScreenSkeleton />;

  const askAdult = !me.me.adult_confirmed;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!consentGiven(consent, askAdult)) {
      setMissing(he.signup.mustAgree);
      return;
    }
    setBusy(true);
    setError(null);
    const agreed = await run(
      api.PUT("/api/me/consent", { body: { privacy_version: PRIVACY_VERSION, adult: consent.adult || !askAdult } }),
    );
    setBusy(false);
    if (!agreed.ok) {
      setError(messageFor(agreed.code));
      return;
    }
    // useMe() reads /api/me again, and the effect above moves on.
    if (me.status === "ready") me.reload();
  }

  return (
    <AuthScreen title={he.consent.title}>
      <p className="text-[17px] font-semibold">
        {me.me.privacy_version === null ? he.consent.first : he.consent.changed}
      </p>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <ConsentBoxes
          value={consent}
          askAdult={askAdult}
          onChange={(value) => {
            setConsent(value);
            if (consentGiven(value, askAdult)) setMissing(null);
          }}
          error={missing}
        />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={busy}>
          {he.consent.agree}
        </Button>
      </form>
      <LogoutButton />
    </AuthScreen>
  );
}
