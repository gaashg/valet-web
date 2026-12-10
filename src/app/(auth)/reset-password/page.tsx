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

import { AuthScreen } from "@/components/auth-screen";
import { Field } from "@/components/field";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { nextPathAfterAuth } from "@/lib/continue";
import { passwordProblem } from "@/lib/flow";
import { useMeOrLogin } from "@/lib/guards";
import { he } from "@/strings/he";

// After a recovery link: choose a new password.
export default function ResetPasswordPage() {
  const router = useRouter();
  const me = useMeOrLogin();
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (me.status === "error") return <ErrorState code={me.code} onRetry={me.reload} />;
  if (me.status !== "ready") return <ScreenSkeleton />;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const problem = passwordProblem(password);
    setFieldError(problem === "short" ? he.signup.passwordTooShort : problem === "long" ? he.signup.passwordTooLong : null);
    setError(null);
    if (problem) return;
    setBusy(true);
    const result = await run(api.POST("/api/auth/password", { body: { password } }));
    if (result.ok) {
      toast(he.reset.done);
      router.replace(await nextPathAfterAuth());
      return;
    }
    setBusy(false);
    if (result.code === "SAME_PASSWORD") setFieldError(he.reset.same);
    else if (result.code === "WEAK_PASSWORD") setFieldError(he.signup.passwordTooShort);
    else if (result.code === "COMMON_PASSWORD") setFieldError(he.signup.passwordCommon);
    else setError(messageFor(result.code));
  }

  return (
    <AuthScreen title={he.reset.title}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field
          label={he.fields.newPassword}
          hint={he.reset.rule}
          error={fieldError}
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          dir="ltr"
          required
          autoFocus
        />
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={busy || !password}>
          {he.reset.submit}
        </Button>
      </form>
    </AuthScreen>
  );
}
