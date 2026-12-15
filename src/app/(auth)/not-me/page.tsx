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
import { Notice } from "@/components/notice";
import { ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { emailLinkToken } from "@/lib/email-change";
import { he } from "@/strings/he";

type State =
  | { status: "loading" }
  | { status: "invalid" }
  | { status: "ask"; token: string }
  | { status: "done" };

/** The token, once: the address bar drops it, so it isn't shared or kept in history. */
function readToken(): State {
  const token = emailLinkToken(window.location.hash);
  window.history.replaceState(null, "", "/not-me");
  return token ? { status: "ask", token } : { status: "invalid" };
}

// /not-me#<token>: the link in the old address's notice after an email change (decision
// 31). Opening it does nothing: mail scanners open links too. Only the button blocks the
// account, until the committee meets the resident and sends a one-time email link.
export default function NotMePage() {
  const [state, setState] = useState<State>({ status: "loading" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    Promise.resolve().then(readToken).then(setState);
  }, []);

  if (state.status === "loading") return <ScreenSkeleton />;

  if (state.status === "invalid") {
    return (
      <AuthScreen title={he.notMe.title}>
        <Notice tone="error">{he.notMe.invalid}</Notice>
        <Button asChild variant="surface" size="lg">
          <Link href="/welcome">{he.notMe.home}</Link>
        </Button>
      </AuthScreen>
    );
  }

  if (state.status === "done") {
    return (
      <AuthScreen title={he.notMe.doneTitle}>
        <Notice tone="success">{he.notMe.doneBody}</Notice>
        <Button asChild variant="surface" size="lg">
          <Link href="/welcome">{he.notMe.home}</Link>
        </Button>
      </AuthScreen>
    );
  }

  return <Ask token={state.token} onDone={() => setState({ status: "done" })} onInvalid={() => setState({ status: "invalid" })} />;
}

function Ask({ token, onDone, onInvalid }: { token: string; onDone: () => void; onInvalid: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function block() {
    setBusy(true);
    setError(null);
    const result = await run(api.POST("/api/email-change/not-me", { body: { token } }));
    setBusy(false);
    if (result.ok) return onDone();
    if (result.code === "INVALID_LINK") return onInvalid();
    setError(messageFor(result.code));
  }

  return (
    <AuthScreen title={he.notMe.title}>
      <div className="flex flex-col gap-4">
        <p className="text-[15px]">{he.notMe.body}</p>
        <div className="flex flex-col gap-1 text-[15px]">
          <p className="font-semibold">{he.notMe.before}</p>
          <ul className="list-disc ps-5">
            {he.notMe.effects.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <Button variant="urgent" size="lg" disabled={busy} needsNetwork onClick={block}>
          {he.notMe.button}
        </Button>
      </div>
    </AuthScreen>
  );
}
