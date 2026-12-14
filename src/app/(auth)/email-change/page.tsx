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
import { ChangeEffects } from "@/components/email-change";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { emailLinkToken } from "@/lib/email-change";
import { he } from "@/strings/he";

type State =
  | { status: "loading" }
  | { status: "invalid"; message: string }
  | { status: "email"; token: string }
  | { status: "code"; token: string; email: string }
  | { status: "done" };

const CODE_DIGITS = 6;

async function checkLink(): Promise<State> {
  const token = emailLinkToken(window.location.hash);
  window.history.replaceState(null, "", "/email-change");
  if (!token) return { status: "invalid", message: he.emailChange.linkInvalid };
  const result = await run(api.POST("/api/email-change/check", { body: { token } }));
  if (result.ok) return { status: "email", token };
  return { status: "invalid", message: result.code === "INVALID_LINK" ? he.emailChange.linkInvalid : messageFor(result.code) };
}

// /email-change#<token>: the committee's one-time link for a resident who lost access
// to their email (open issue 30). The token stays in the fragment, so it never reaches
// a server log, and only in this page's memory once read. The page never shows the
// account's current address: whoever holds the link learns nothing from it.
export default function EmailChangePage() {
  const [state, setState] = useState<State>({ status: "loading" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    checkLink()
      .catch((): State => ({ status: "invalid", message: he.common.genericError }))
      .then(setState);
  }, []);

  if (state.status === "loading") return <ScreenSkeleton />;

  if (state.status === "invalid") {
    return (
      <AuthScreen title={he.emailChange.linkTitle}>
        <Notice tone="error">{state.message}</Notice>
        <Button asChild variant="surface" size="lg">
          <Link href="/welcome">{he.common.back}</Link>
        </Button>
      </AuthScreen>
    );
  }

  if (state.status === "done") {
    return (
      <AuthScreen title={he.emailChange.doneTitle}>
        <Notice tone="success">{he.emailChange.doneBody}</Notice>
        <Button asChild size="lg">
          <Link href="/login">{he.emailChange.toLogin}</Link>
        </Button>
      </AuthScreen>
    );
  }

  if (state.status === "email") {
    return (
      <NewAddress
        token={state.token}
        onSent={(email) => setState({ status: "code", token: state.token, email })}
        onInvalid={setState}
      />
    );
  }

  return (
    <CodeStep
      token={state.token}
      email={state.email}
      onBack={() => setState({ status: "email", token: state.token })}
      onDone={() => setState({ status: "done" })}
      onInvalid={setState}
    />
  );
}

/** The new address, and what the change does before it happens. */
function NewAddress({
  token,
  onSent,
  onInvalid,
}: {
  token: string;
  onSent: (email: string) => void;
  onInvalid: (state: State) => void;
}) {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const address = email.trim();
    setEmailError(address ? null : he.common.required);
    setError(null);
    if (!address) return;
    setBusy(true);
    const result = await run(api.POST("/api/email-change/code", { body: { token, email: address } }));
    setBusy(false);
    if (result.ok) return onSent(address);
    if (result.code === "INVALID_EMAIL") return setEmailError(messageFor(result.code));
    if (result.code === "INVALID_LINK") return onInvalid({ status: "invalid", message: he.emailChange.linkInvalid });
    setError(messageFor(result.code));
  }

  return (
    <AuthScreen title={he.emailChange.linkTitle}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <p className="text-[15px]">{he.emailChange.linkBody}</p>
        <Field
          label={he.emailChange.newEmail}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={emailError}
          type="email"
          inputMode="email"
          autoComplete="off"
          dir="ltr"
          maxLength={254}
          markRequired
        />
        <ChangeEffects />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={busy}>
          {he.emailChange.sendCode}
        </Button>
      </form>
    </AuthScreen>
  );
}

/** The code sent to the new address; with it, the address changes. */
function CodeStep({
  token,
  email,
  onBack,
  onDone,
  onInvalid,
}: {
  token: string;
  email: string;
  onBack: () => void;
  onDone: () => void;
  onInvalid: (state: State) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (code.length !== CODE_DIGITS) return setError(he.common.required);
    setBusy(true);
    const result = await run(api.POST("/api/email-change", { body: { token, email, code } }));
    setBusy(false);
    if (result.ok) return onDone();
    setError(result.code === "INVALID_LINK" ? he.emailChange.wrongCode : messageFor(result.code));
  }

  async function resend() {
    setBusy(true);
    setError(null);
    const result = await run(api.POST("/api/email-change/code", { body: { token, email } }));
    setBusy(false);
    if (result.ok) return setCode("");
    if (result.code === "INVALID_LINK") return onInvalid({ status: "invalid", message: he.emailChange.linkInvalid });
    setError(messageFor(result.code));
  }

  return (
    <AuthScreen title={he.emailChange.linkTitle}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <p className="text-[15px]">
          {he.emailChange.codeSentTo} <bdi dir="ltr">{email}</bdi>
        </p>
        <Field
          label={he.emailChange.code}
          hint={he.joinRequest.codeHint}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_DIGITS))}
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          markRequired
        />
        <ChangeEffects />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={busy}>
          {he.emailChange.submit}
        </Button>
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="surface" disabled={busy} onClick={resend}>
            {he.emailChange.resendOne}
          </Button>
          <Button type="button" variant="surface" disabled={busy} onClick={onBack}>
            {he.emailCode.back}
          </Button>
        </div>
      </form>
    </AuthScreen>
  );
}
