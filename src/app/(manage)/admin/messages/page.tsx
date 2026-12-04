// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { SendIcon } from "lucide-react";
import { useId, useState } from "react";

import { ChoiceChip } from "@/components/choice-chip";
import { ConfirmSheet } from "@/components/confirm-sheet";
import { ScreenTitle, useManage } from "@/components/manage-shell";
import { Notice } from "@/components/notice";
import { ErrorState, ScreenSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { compareLabels } from "@/lib/admin";
import { api, run } from "@/lib/api/client";
import { messageFor } from "@/lib/api/messages";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { he } from "@/strings/he";

const MAX_LENGTH = 500; // the server's limit
const loadMembers = () => run(api.GET("/api/admin/members"));

// Design 10.2, screen 23: a message to one resident or to the whole building. Each
// one gets it on their own channel; the server keeps no copy of the text in the log.
export default function MessagesPage() {
  const { me } = useManage();
  const { state, reload } = useLoad(loadMembers);
  const [toAll, setToAll] = useState(true);
  const [userId, setUserId] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const pickId = useId();
  const textId = useId();

  if (state.status === "error") return <ErrorState code={state.code} onRetry={reload} />;
  if (state.status !== "ready") return <ScreenSkeleton />;
  const t = he.admin.messages;
  const residents = state.data
    .filter((member) => member.status === "active" && member.user_id !== me.user_id)
    .sort((a, b) => compareLabels(a.full_name ?? "", b.full_name ?? ""));
  const trimmed = text.trim();
  const ready = trimmed.length > 0 && trimmed.length <= MAX_LENGTH && (toAll || userId !== "");

  async function send() {
    setBusy(true);
    setError(null);
    const result = await run(
      api.POST("/api/admin/messages", { body: { text: trimmed, user_id: toAll ? null : userId } }),
    );
    setBusy(false);
    setConfirming(false);
    if (!result.ok) {
      setError(messageFor(result.code));
      return;
    }
    setText("");
    toast(t.sent(result.data.sent_to));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready) return;
    if (toAll) setConfirming(true);
    else void send();
  }

  return (
    <>
      <ScreenTitle>{t.title}</ScreenTitle>
      <form
        onSubmit={submit}
        className="flex flex-col gap-4 rounded-card border-ink bg-surface p-4 shadow-hard-md"
        noValidate
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[15px] font-semibold">{t.to}</legend>
          <div className="flex flex-wrap gap-2">
            <ChoiceChip selected={toAll} onToggle={() => setToAll(true)}>
              {t.all}
            </ChoiceChip>
            <ChoiceChip selected={!toAll} onToggle={() => setToAll(false)}>
              {t.one}
            </ChoiceChip>
          </div>
        </fieldset>

        {!toAll &&
          (residents.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">{t.noMembers}</p>
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor={pickId}>{t.pick}</Label>
              <select
                id={pickId}
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
                className={cn(
                  "h-12 w-full rounded-small border-ink bg-surface px-4 ticket:border-2 text-base text-foreground",
                  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
                )}
              >
                <option value="">{t.pickPlaceholder}</option>
                {residents.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.full_name ?? he.admin.members.noName}
                    {member.spots.length > 0 ? ` · ${member.spots.map(he.spot).join(", ")}` : ""}
                  </option>
                ))}
              </select>
            </div>
          ))}

        <div className="flex flex-col gap-2">
          <Label htmlFor={textId}>{t.text}</Label>
          <Textarea
            id={textId}
            value={text}
            maxLength={MAX_LENGTH}
            rows={5}
            onChange={(event) => setText(event.target.value)}
            aria-describedby={`${textId}-left`}
          />
          <p id={`${textId}-left`} className="text-[13px] text-muted-foreground" aria-live="polite">
            {t.left(MAX_LENGTH - text.length)}
          </p>
        </div>

        <ul className="flex list-disc flex-col gap-1 ps-5 text-[13px] text-muted-foreground">
          <li>{t.how}</li>
          <li>{t.limit}</li>
          <li>{t.private}</li>
        </ul>

        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" size="lg" disabled={busy || !ready}>
          <SendIcon strokeWidth={2.6} aria-hidden />
          {t.send}
        </Button>
      </form>

      <ConfirmSheet
        question={confirming ? t.confirmAll : null}
        confirmLabel={t.send}
        busy={busy}
        onConfirm={send}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
