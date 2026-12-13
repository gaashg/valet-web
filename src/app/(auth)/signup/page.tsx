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
import { useEffect, useRef, useState } from "react";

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

/**
 * The signup's send. It answers no sooner than the API's floor (about 5 seconds), so the
 * code step shows at once and says only when the send failed, or when a resend went.
 */
type Sending = { status: "sending" | "sent" | "failed"; message?: string; again: boolean };

// Signup step 1: the account, only with an invite. Step 2 comes after the email link.
// Without an invite, a person asks to join instead, and the account is made only when
// an admin approves (open issue 13).
export default function SignupPage() {
  const router = useRouter();
  const hasInvite = useHasInvite();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState<Sending>({ status: "sent", again: false });
  const latestSend = useRef(0);
  const step = he.signup.stepOf(1, signupSteps(hasInvite));

  // Read the token here, not the hook's value: the hook says "no invite" until hydration.
  useEffect(() => {
    if (getInviteToken() === null) router.replace("/join-request");
  }, [router]);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const problem = password ? passwordProblem(password) : null;
    setPasswordError(problem === "short" ? he.signup.passwordTooShort : problem === "long" ? he.signup.passwordTooLong : null);
    if (problem) return;
    const address = email.trim();
    send(address, false);
    setSentTo(address);
  }

  /**
   * Sending again repeats the signup: for an account that exists, the API sends the
   * confirmation again, and it also covers a first send that failed. Only the latest
   * send's answer counts. A password the API refuses (a common one) goes back to the form.
   */
  function send(address: string, again: boolean) {
    const id = ++latestSend.current;
    setSending({ status: "sending", again });
    void run(api.POST("/api/auth/signup", { body: { email: address, password: password || null } })).then((result) => {
      if (id !== latestSend.current) return;
      if (result.ok) setSending({ status: "sent", again });
      else if (result.code === "WEAK_PASSWORD" || result.code === "COMMON_PASSWORD") {
        setPasswordError(result.code === "WEAK_PASSWORD" ? he.signup.passwordTooShort : he.signup.passwordCommon);
        setSending({ status: "sent", again: false });
        setSentTo(null);
      } else setSending({ status: "failed", message: messageFor(result.code), again });
    });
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
        {sending.again && sending.status === "sent" && <Notice tone="success">{he.signup.resent}</Notice>}
        {sending.status === "failed" && <Notice tone="error">{sending.message}</Notice>}
        <Button variant="surface" onClick={() => send(sentTo, true)} disabled={sending.status === "sending"} needsNetwork>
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
          autoComplete="off"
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
        <Button type="submit" size="lg" disabled={!email.trim()}>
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
