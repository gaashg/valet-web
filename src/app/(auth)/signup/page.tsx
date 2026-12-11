// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { MailIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { EmailCodeForm } from "@/components/email-code";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { passwordProblem } from "@/lib/flow";
import { getInviteToken } from "@/lib/invite";
import { signupSteps, useHasInvite } from "@/lib/use-invite";
import { he } from "@/strings/he";

// Signup step 1: the account, only with an invite. Step 2 comes after the email link.
// Without an invite, a person asks to join instead, and the account is made only when
// an admin approves (open issue 13).
export default function SignupPage() {
  const router = useRouter();
  const hasInvite = useHasInvite();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const step = he.signup.stepOf(1, signupSteps(hasInvite));

  // Read the token here, not the hook's value: the hook says "no invite" until hydration.
  useEffect(() => {
    if (getInviteToken() === null) router.replace("/join-request");
  }, [router]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const problem = password ? passwordProblem(password) : null;
    setPasswordError(problem === "short" ? he.signup.passwordTooShort : problem === "long" ? he.signup.passwordTooLong : null);
    if (problem) return;
    setBusy(true);
    const address = email.trim();
    const result = await run(api.POST("/api/auth/signup", { body: { email: address, password: password || null } }));
    setBusy(false);
    if (result.ok) setSentTo(address);
    else if (result.code === "WEAK_PASSWORD") setPasswordError(he.signup.passwordTooShort);
    else if (result.code === "COMMON_PASSWORD") setPasswordError(he.signup.passwordCommon);
    else setError(messageFor(result.code));
  }

  async function resend() {
    if (!sentTo) return;
    setBusy(true);
    const result = await run(api.POST("/api/auth/resend", { body: { email: sentTo } }));
    setBusy(false);
    if (result.ok) setResent(true);
    else setError(messageFor(result.code));
  }

  if (!hasInvite) return null;

  if (sentTo) {
    return (
      <AuthScreen title={he.signup.checkEmailTitle} step={step}>
        <div className="flex items-start gap-3">
          <MailIcon className="mt-1 size-8 shrink-0" strokeWidth={2.4} aria-hidden />
          <p className="text-[15px]">
            {he.signup.checkEmailBody} <bdi className="font-semibold">{sentTo}</bdi>.{" "}
            {he.signup.checkEmailNext}
          </p>
        </div>
        <EmailCodeForm email={sentTo} type="signup" />
        {resent && <Notice tone="success">{he.signup.resent}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        <Button variant="surface" onClick={resend} disabled={busy}>
          {he.signup.resend}
        </Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title={he.signup.accountTitle} step={step}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field
          label={he.fields.email}
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          inputMode="email"
          dir="ltr"
          markRequired
        />
        <Field
          label={he.signup.passwordOptional}
          hint={he.signup.passwordHint}
          error={passwordError}
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          dir="ltr"
        />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={busy || !email.trim()}>
          {he.signup.createAccount}
        </Button>
      </form>
      <p className="flex items-center gap-1 text-[15px]">
        {he.signup.haveAccount}
        <Button asChild variant="link">
          <Link href="/login">{he.signup.toLogin}</Link>
        </Button>
      </p>
    </AuthScreen>
  );
}
