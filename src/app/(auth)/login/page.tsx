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
import { useRef, useState } from "react";

import { AuthScreen } from "@/components/auth-screen";
import { EmailCodeForm, type EmailCodeType } from "@/components/email-code";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { api, run, type Schemas } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { nextPathAfterAuth } from "@/lib/continue";
import { needsSecondFactor, setSession } from "@/lib/session";
import { he } from "@/strings/he";

type Message = { tone: "info" | "success" | "error"; text: string; resend?: boolean };
type SendKind = "magic-link" | "recover" | "resend";
/**
 * An email send. It answers no sooner than the API's floor (about 5 seconds), so the code
 * step shows at once and says only when the send failed, or when a resend went.
 */
type Sending = { status: "sending" | "sent" | "failed"; message?: string; again: boolean };

const CODE_TYPES: Record<SendKind, EmailCodeType> = { "magic-link": "email", recover: "recovery", resend: "signup" };
const SENT_TEXT: Record<SendKind, string> = {
  "magic-link": he.login.linkSent,
  recover: he.login.resetSent,
  resend: he.signup.resent,
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  // A password session that still needs the code: the server answers with its tokens
  // instead of setting cookies, and they stay in memory only, so a reload or another
  // tab can't use it (CR-5). The code's answer puts the full session in the cookies.
  const [pending, setPending] = useState<Schemas["SessionOut"] | null>(null);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<SendKind | null>(null);
  const [sending, setSending] = useState<Sending>({ status: "sent", again: false });
  const latestSend = useRef(0);

  async function finish() {
    router.replace(await nextPathAfterAuth());
  }

  async function onLogin(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const result = await run(api.POST("/api/auth/login", { body: { email: email.trim(), password } }));
    if (result.ok) {
      if (needsSecondFactor(result.data)) {
        setPending(result.data);
        setBusy(false);
        return;
      }
      setSession(result.data);
      await finish();
      return;
    }
    setBusy(false);
    if (result.code === "INVALID_CREDENTIALS") setMessage({ tone: "error", text: he.login.invalidCredentials });
    else if (result.code === "EMAIL_NOT_CONFIRMED")
      setMessage({ tone: "info", text: he.login.emailNotConfirmed, resend: true });
    else setMessage({ tone: "error", text: messageFor(result.code) });
  }

  // "שלחו לי קישור", "שכחתי סיסמה" and resend all start from the email field
  // and always get the same answer, whether or not the account exists.
  function sendLink(kind: SendKind) {
    if (!email.trim()) {
      setMessage({ tone: "error", text: he.login.emailFirst });
      return;
    }
    setMessage(null);
    send(kind, false);
    setSent(kind); // then the code from the email (CR-1)
  }

  /** Only the latest send's answer counts: going back and choosing again sends anew. */
  function send(kind: SendKind, again: boolean) {
    const id = ++latestSend.current;
    setSending({ status: "sending", again });
    const body = { email: email.trim() };
    const call =
      kind === "magic-link"
        ? api.POST("/api/auth/magic-link", { body })
        : kind === "recover"
          ? api.POST("/api/auth/recover", { body })
          : api.POST("/api/auth/resend", { body });
    void run(call).then((result) => {
      if (id !== latestSend.current) return;
      setSending(result.ok ? { status: "sent", again } : { status: "failed", message: messageFor(result.code), again });
    });
  }

  async function onMfa(event: React.FormEvent) {
    event.preventDefault();
    if (!pending?.mfa_factor_id || !pending.access_token) return;
    setBusy(true);
    setMessage(null);
    const result = await run(
      api.POST("/api/auth/mfa/verify", {
        body: { factor_id: pending.mfa_factor_id, code: code.trim() },
        headers: { Authorization: `Bearer ${pending.access_token}` },
      }),
    );
    if (result.ok) {
      setSession(result.data);
      await finish();
      return;
    }
    setBusy(false);
    setMessage({
      tone: "error",
      text: result.code === "MFA_INVALID_CODE" ? he.login.mfaInvalid : messageFor(result.code),
    });
  }

  if (pending) {
    return (
      <AuthScreen title={he.login.mfaTitle}>
        <form onSubmit={onMfa} className="flex flex-col gap-4" noValidate>
          <Field
            label={he.fields.mfaCode}
            hint={he.login.mfaHint}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            dir="ltr"
            required
            autoFocus
          />
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
          <Button type="submit" size="lg" disabled={busy || code.trim().length < 6}>
            {he.login.mfaSubmit}
          </Button>
        </form>
      </AuthScreen>
    );
  }

  if (sent) {
    return (
      <AuthScreen title={he.emailCode.title}>
        {sending.status === "failed" ? (
          <Notice tone="error">{sending.message}</Notice>
        ) : (
          <Notice tone="success">{sending.again && sending.status === "sent" ? he.signup.resent : SENT_TEXT[sent]}</Notice>
        )}
        <EmailCodeForm email={email.trim()} type={CODE_TYPES[sent]} />
        <Button variant="surface" onClick={() => send(sent, true)} disabled={sending.status === "sending"} needsNetwork>
          {he.signup.resend}
        </Button>
        <Button variant="link" className="self-start" onClick={() => setSent(null)}>
          {he.emailCode.back}
        </Button>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title={he.login.title}>
      <form onSubmit={onLogin} className="flex flex-col gap-4" noValidate>
        <Field
          label={he.fields.email}
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          inputMode="email"
          dir="ltr"
          required
        />
        <Field
          label={he.fields.password}
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          dir="ltr"
          required
        />
        {message && (
          <Notice tone={message.tone}>
            <p>{message.text}</p>
            {message.resend && (
              <Button variant="link" className="-ms-1" onClick={() => sendLink("resend")} disabled={busy} needsNetwork>
                {he.login.resendConfirm}
              </Button>
            )}
          </Notice>
        )}
        <Button type="submit" size="lg" disabled={busy || !email.trim() || !password}>
          {he.login.submit}
        </Button>
      </form>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="surface" onClick={() => sendLink("magic-link")} disabled={busy} needsNetwork>
          {he.login.magicLink}
        </Button>
        <Button variant="surface" onClick={() => sendLink("recover")} disabled={busy} needsNetwork>
          {he.login.forgot}
        </Button>
      </div>
      <p className="flex items-center gap-1 text-[15px]">
        {he.login.noAccount}
        <Button asChild variant="link">
          <Link href="/join-request">{he.login.toSignup}</Link>
        </Button>
      </p>
    </AuthScreen>
  );
}
