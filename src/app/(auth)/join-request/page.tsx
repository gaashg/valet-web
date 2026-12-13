// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { MailIcon, SendIcon, ShieldCheckIcon } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { ChoiceChip } from "@/components/choice-chip";
import { type Consent, ConsentBoxes, consentGiven } from "@/components/consent-boxes";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { isPhone } from "@/lib/flow";
import { he } from "@/strings/he";

type Step = "building" | "details" | "code" | "sent";
type Details = { fullName: string; phone: string; email: string };
/**
 * The email code's send. It answers no sooner than the API's floor (about 5 seconds),
 * so the code step shows at once and says only when the send failed, or when a resend went.
 */
type Sending = { status: "sending" | "sent" | "failed"; message?: string; again: boolean };

const CODE_DIGITS = 6;

// Asking to join with no account (open issue 13). No login: the building code, then the
// details, then the code from the email. The account is made only when an admin approves,
// and the approval email has a link to choose a password.
export default function JoinRequestPage() {
  const [step, setStep] = useState<Step>("building");
  const [building, setBuilding] = useState<Schemas["BuildingPreviewOut"] | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [spots, setSpots] = useState<string[]>([]);
  const [details, setDetails] = useState<Details>({ fullName: "", phone: "", email: "" });
  const [sending, setSending] = useState<Sending>({ status: "sent", again: false });
  const latestSend = useRef(0);

  /** Only the latest send's answer counts: going back and on again sends anew. */
  function sendCode(email: string, again: boolean) {
    const id = ++latestSend.current;
    setSending({ status: "sending", again });
    void run(api.POST("/api/join-requests/code", { body: { email } })).then((result) => {
      if (id !== latestSend.current) return;
      setSending(result.ok ? { status: "sent", again } : { status: "failed", message: messageFor(result.code), again });
    });
  }

  function restart() {
    setBuilding(null);
    setStep("building");
  }

  if (step === "sent" && building) {
    return (
      <AuthScreen title={he.joinRequest.sentTitle}>
        <div className="flex items-start gap-3">
          <SendIcon className="mt-1 size-8 shrink-0" strokeWidth={2.4} aria-hidden />
          <p className="text-[15px]">{he.joinRequest.sentBody(building.building_name)}</p>
        </div>
        <p className="text-[13px] text-muted-foreground">{he.joinRequest.sentNote}</p>
        <Button asChild variant="surface">
          <Link href="/welcome">{he.joinRequest.done}</Link>
        </Button>
      </AuthScreen>
    );
  }
  if (step === "code" && building) {
    return (
      <CodeStep
        building={building}
        joinCode={joinCode}
        spots={spots}
        details={details}
        sending={sending}
        onResend={() => sendCode(details.email, true)}
        onSent={() => setStep("sent")}
        onBack={() => setStep("details")}
        onRestart={restart}
      />
    );
  }
  if (step === "details" && building) {
    return (
      <DetailsStep
        building={building}
        details={details}
        onBack={() => setStep("building")}
        onNext={(value) => {
          setDetails(value);
          sendCode(value.email, false);
          setStep("code");
        }}
      />
    );
  }
  return (
    <BuildingStep
      building={building}
      initialSpots={spots}
      onBuilding={(found, code) => {
        setBuilding(found);
        setJoinCode(code);
        setSpots([]);
      }}
      onNext={(chosen) => {
        setSpots(chosen);
        setStep("details");
      }}
    />
  );
}

function BuildingStep({
  building,
  initialSpots,
  onBuilding,
  onNext,
}: {
  building: Schemas["BuildingPreviewOut"] | null;
  initialSpots: string[];
  onBuilding: (building: Schemas["BuildingPreviewOut"] | null, code: string) => void;
  onNext: (spots: string[]) => void;
}) {
  const [code, setCode] = useState("");
  const [spots, setSpots] = useState<string[]>(initialSpots);
  const [noSpot, setNoSpot] = useState(false);
  const spotsLabel = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onCheck(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const joinCode = code.trim().toUpperCase();
    const result = await run(api.POST("/api/join-requests/check", { body: { join_code: joinCode } }));
    setBusy(false);
    setSpots([]);
    setNoSpot(false);
    if (result.ok) {
      onBuilding(result.data, joinCode);
    } else {
      onBuilding(null, "");
      setError(result.code === "INVALID_JOIN_CODE" ? he.signup.invalidCode : messageFor(result.code));
    }
  }

  function toggleSpot(label: string) {
    setNoSpot(false);
    setSpots((current) => (current.includes(label) ? current.filter((s) => s !== label) : [...current, label]));
  }

  function next() {
    if (!noSpot && spots.length === 0) {
      setError(he.signup.pickSpotOrNone);
      return;
    }
    onNext(noSpot ? [] : spots);
  }

  return (
    <AuthScreen title={he.signup.buildingTitle} step={he.signup.stepOf(1, 3)}>
      <form onSubmit={onCheck} className="flex items-end gap-3" noValidate>
        <div className="flex-1">
          <Field
            label={he.fields.joinCode}
            hint={building ? undefined : he.signup.joinCodeHint}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            className="text-center font-semibold tracking-[0.2em] uppercase"
            required
          />
        </div>
        <Button type="submit" variant="secondary" disabled={busy || code.trim().length < 4} className={building ? "" : "mb-6"}>
          {he.signup.checkCode}
        </Button>
      </form>

      {building && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-[20px] font-semibold">{he.signup.building(building.building_name)}</legend>
          <p id={spotsLabel} className="text-[15px] font-semibold">
            {he.signup.chooseSpots}
          </p>
          <p className="-mt-2 text-[13px] text-muted-foreground">{he.signup.chooseSpotsHint}</p>
          {building.spots.length === 0 && <p className="text-[15px]">{he.signup.noSpotsListed}</p>}
          <div role="group" aria-labelledby={spotsLabel} className="flex flex-wrap gap-2">
            {building.spots.map((label) => (
              <ChoiceChip key={label} selected={spots.includes(label)} onToggle={() => toggleSpot(label)}>
                {he.spot(label)}
              </ChoiceChip>
            ))}
          </div>
          <ChoiceChip
            selected={noSpot}
            onToggle={() => {
              setNoSpot(!noSpot);
              setSpots([]);
            }}
            className="self-start"
          >
            {he.signup.noSpot}
          </ChoiceChip>
        </fieldset>
      )}

      {error && <Notice tone="error">{error}</Notice>}

      {building && (
        <Button size="lg" onClick={next}>
          {he.common.next}
        </Button>
      )}
      <HaveAccount />
    </AuthScreen>
  );
}

function DetailsStep({
  building,
  details,
  onBack,
  onNext,
}: {
  building: Schemas["BuildingPreviewOut"];
  details: Details;
  onBack: () => void;
  onNext: (details: Details) => void;
}) {
  const [fullName, setFullName] = useState(details.fullName);
  const [phone, setPhone] = useState(details.phone);
  const [email, setEmail] = useState(details.email);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; email?: string; consent?: string }>({});
  const [consent, setConsent] = useState<Consent>({ adult: false, policy: false });

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const name = fullName.trim();
    const address = email.trim();
    const found = {
      name: name.length < 2 ? he.common.required : undefined,
      phone: !phone.trim() ? he.common.required : !isPhone(phone) ? he.signup.invalidPhone : undefined,
      email: !address.includes("@") ? he.errors.INVALID_EMAIL : undefined,
      consent: consentGiven(consent) ? undefined : he.signup.mustAgree,
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    onNext({ fullName: name, phone: phone.trim(), email: address });
  }

  return (
    <AuthScreen title={he.signup.detailsTitle} step={he.signup.stepOf(2, 3)}>
      <p className="text-[15px] font-semibold">{he.signup.building(building.building_name)}</p>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field
          label={he.fields.fullName}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          error={errors.name}
          autoComplete="off"
          maxLength={100}
          markRequired
        />
        <Field
          label={he.fields.phone}
          hint={he.signup.phoneHint}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          error={errors.phone}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          dir="ltr"
          maxLength={30}
          markRequired
        />
        <Field
          label={he.fields.email}
          hint={he.joinRequest.emailHint}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
          type="email"
          inputMode="email"
          autoComplete="off"
          dir="ltr"
          maxLength={254}
          markRequired
        />
        <section aria-labelledby="privacy-title" className="flex flex-col gap-2 rounded-small border-ink bg-chip p-4">
          <h2 id="privacy-title" className="flex items-center gap-2 text-[15px] font-bold">
            <ShieldCheckIcon className="size-5" strokeWidth={2.6} aria-hidden />
            {he.signup.privacyTitle}
          </h2>
          <ul className="flex list-disc flex-col gap-1 ps-5 text-[13px]">
            {he.joinRequest.privacy.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        <ConsentBoxes
          value={consent}
          onChange={(value) => {
            setConsent(value);
            if (consentGiven(value)) setErrors((current) => ({ ...current, consent: undefined }));
          }}
          error={errors.consent ?? null}
        />
        <Button type="submit" size="lg" disabled={!consentGiven(consent)}>
          {he.joinRequest.sendCode}
        </Button>
        <Button type="button" variant="surface" onClick={onBack}>
          {he.common.back}
        </Button>
      </form>
    </AuthScreen>
  );
}

function CodeStep({
  building,
  joinCode,
  spots,
  details,
  sending,
  onResend,
  onSent,
  onBack,
  onRestart,
}: {
  building: Schemas["BuildingPreviewOut"];
  joinCode: string;
  spots: string[];
  details: Details;
  sending: Sending;
  onResend: () => void;
  onSent: () => void;
  onBack: () => void;
  onRestart: () => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasAccount, setHasAccount] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await run(
      api.POST("/api/join-requests", {
        body: {
          email: details.email,
          code,
          join_code: joinCode,
          spots,
          full_name: details.fullName,
          phone: details.phone,
          adult: true,
        },
      }),
    );
    setBusy(false);
    if (result.ok) onSent();
    else if (result.code === "INVALID_LINK") setError(he.emailCode.invalid);
    else if (result.code === "ACCOUNT_EXISTS") setHasAccount(true);
    else if (result.code === "INVALID_JOIN_CODE" || result.code === "SPOT_NOT_FOUND") onRestart();
    else setError(messageFor(result.code));
  }

  function resend() {
    setError(null);
    onResend();
  }

  if (hasAccount) {
    return (
      <AuthScreen title={he.joinRequest.hasAccountTitle}>
        <p className="text-[15px]">{he.joinRequest.hasAccountBody}</p>
        <Button asChild size="lg">
          <Link href="/login">{he.signup.toLogin}</Link>
        </Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title={he.joinRequest.codeTitle} step={he.signup.stepOf(3, 3)}>
      <div className="flex items-start gap-3">
        <MailIcon className="mt-1 size-8 shrink-0" strokeWidth={2.4} aria-hidden />
        <p className="text-[15px]">
          {he.joinRequest.codeSentTo} <bdi className="font-semibold">{details.email}</bdi>.{" "}
          {he.joinRequest.codeHint}
        </p>
      </div>
      <p className="text-[15px] font-semibold">{he.signup.building(building.building_name)}</p>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field
          label={he.fields.emailCode}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_DIGITS))}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          dir="ltr"
          required
        />
        {sending.status === "sent" && sending.again && <Notice tone="success">{he.signup.resent}</Notice>}
        {sending.status === "failed" && <Notice tone="error">{sending.message}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={busy || code.length < CODE_DIGITS}>
          {he.joinRequest.submit}
        </Button>
      </form>
      <div className="flex flex-col gap-2">
        <Button variant="surface" onClick={resend} disabled={busy || sending.status === "sending"} needsNetwork>
          {he.signup.resend}
        </Button>
        <Button variant="link" onClick={onBack}>
          {he.emailCode.back}
        </Button>
      </div>
    </AuthScreen>
  );
}

function HaveAccount() {
  return (
    <p className="flex items-center gap-1 text-[15px]">
      {he.signup.haveAccount}
      <Button asChild variant="link">
        <Link href="/login">{he.signup.toLogin}</Link>
      </Button>
    </p>
  );
}
