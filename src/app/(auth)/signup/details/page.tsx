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
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { type Consent, ConsentBoxes, consentGiven } from "@/components/consent-boxes";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { nextPathAfterAuth } from "@/lib/continue";
import { clearJoinDraft, getJoinDraft, isPhone, pathFor, type JoinDraft } from "@/lib/flow";
import { useMeOrLogin } from "@/lib/guards";
import { clearInviteToken, getInviteToken } from "@/lib/invite";
import { PRIVACY_VERSION } from "@/lib/privacy";
import { he } from "@/strings/he";

type Source = { kind: "invite"; token: string } | { kind: "code"; draft: JoinDraft };

// Signup step 3: name, phone, the privacy note and the consent boxes (DR-16). The
// consent is recorded first, then the person joins with the building code from step 2,
// or accepts the invite.
export default function SignupDetailsPage() {
  const router = useRouter();
  const me = useMeOrLogin();
  // null until the user types: then the profile's values show as defaults.
  const [fullName, setFullName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [consent, setConsent] = useState<Consent>({ adult: false, policy: false });
  const [consentError, setConsentError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Read once /api/me answered, which is always after hydration.
  const source = useMemo<Source | null>(() => {
    if (me.status !== "ready") return null;
    const token = getInviteToken();
    if (token) return { kind: "invite", token };
    const draft = getJoinDraft();
    return draft ? { kind: "code", draft } : null;
  }, [me]);

  useEffect(() => {
    if (me.status !== "ready") return;
    const target = pathFor(me.me, getInviteToken() !== null);
    // Without an invite, pathFor says step 2; a code checked there brings the person here.
    const signingUp = target === "/signup/details" || target === "/signup/building";
    if (!signingUp) router.replace(target);
    else if (!source) router.replace("/signup/building");
  }, [me, source, router]);

  if (me.status === "error") return <ErrorState code={me.code} onRetry={me.reload} />;
  if (me.status !== "ready" || !source) return <ScreenSkeleton />;

  const nameValue = fullName ?? me.me.full_name ?? "";
  const phoneValue = phone ?? me.me.phone ?? "";
  const step = source.kind === "invite" ? he.signup.stepOf(2, 2) : he.signup.stepOf(3, 3);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!source) return;
    const name = nameValue.trim();
    const badName = name.length < 2 ? he.common.required : null;
    const badPhone = !phoneValue.trim() ? he.common.required : !isPhone(phoneValue) ? he.signup.invalidPhone : null;
    const badConsent = consentGiven(consent) ? null : he.signup.mustAgree;
    setNameError(badName);
    setPhoneError(badPhone);
    setConsentError(badConsent);
    setError(null);
    if (badName || badPhone || badConsent) return;

    setBusy(true);
    const agreed = await run(api.PUT("/api/me/consent", { body: { privacy_version: PRIVACY_VERSION, adult: true } }));
    if (!agreed.ok) {
      setBusy(false);
      setError(messageFor(agreed.code));
      return;
    }
    const contact = { full_name: name, phone: phoneValue.trim() };
    const result =
      source.kind === "invite"
        ? await run(api.POST("/api/invites/accept", { body: { token: source.token, ...contact } }))
        : await run(
            api.POST("/api/join", {
              body: { join_code: source.draft.joinCode, spots: source.draft.spots, ...contact },
            }),
          );

    if (result.ok || result.code === "ALREADY_MEMBER") {
      clearJoinDraft();
      clearInviteToken();
      router.replace(await nextPathAfterAuth());
      return;
    }
    setBusy(false);
    if (result.code === "INVITE_INVALID") {
      clearInviteToken();
      setError(he.invite.invalid);
    } else if (result.code === "INVALID_JOIN_CODE" || result.code === "SPOT_NOT_FOUND") {
      clearJoinDraft();
      router.replace("/signup/building");
    } else {
      setError(messageFor(result.code));
    }
  }

  return (
    <AuthScreen title={he.signup.detailsTitle} step={step}>
      {source.kind === "code" && (
        <p className="text-[15px] font-semibold">{he.signup.building(source.draft.buildingName)}</p>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field
          label={he.fields.fullName}
          value={nameValue}
          onChange={(event) => setFullName(event.target.value)}
          error={nameError}
          autoComplete="name"
          maxLength={100}
          required
        />
        <Field
          label={he.fields.phone}
          hint={he.signup.phoneHint}
          value={phoneValue}
          onChange={(event) => setPhone(event.target.value)}
          error={phoneError}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          maxLength={30}
          required
        />
        <section aria-labelledby="privacy-title" className="flex flex-col gap-2 rounded-small border-ink bg-chip p-4">
          <h2 id="privacy-title" className="flex items-center gap-2 text-[15px] font-bold">
            <ShieldCheckIcon className="size-5" strokeWidth={2.6} aria-hidden />
            {he.signup.privacyTitle}
          </h2>
          <ul className="flex list-disc flex-col gap-1 ps-5 text-[13px]">
            {he.signup.privacy.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        <ConsentBoxes
          value={consent}
          onChange={(value) => {
            setConsent(value);
            if (consentGiven(value)) setConsentError(null);
          }}
          error={consentError}
        />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={busy}>
          {he.signup.finish}
        </Button>
      </form>
    </AuthScreen>
  );
}
