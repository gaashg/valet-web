// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.
"use client";

import { CheckIcon } from "lucide-react";
import { useState } from "react";

import { toast } from "@/components/ui/toast";
import { messageFor } from "@/lib/api/messages";
import { useOnline } from "@/lib/online";
import { THEMES, type Theme } from "@/lib/theme";
import { chooseTheme, useTheme } from "@/lib/use-theme";
import { he } from "@/strings/he";

/**
 * The theme choice (design 11.3): one radio card per theme, each with a small
 * preview drawn in that theme's own colours and fonts. Saved in the profile first,
 * so a failure changes nothing.
 */
export function ThemePicker() {
  const theme = useTheme();
  const online = useOnline();
  const [busy, setBusy] = useState(false);

  async function pick(next: Theme) {
    if (next === theme) return;
    setBusy(true);
    const answer = await chooseTheme(next);
    setBusy(false);
    if (answer.ok) toast(he.settings.theme.chosen(he.settings.theme.names[next]));
    else toast(messageFor(answer.code), { tone: "error" });
  }

  return (
    <fieldset disabled={busy || !online} className="grid grid-cols-2 gap-3">
      <legend className="sr-only">{he.settings.theme.title}</legend>
      {THEMES.map((option) => {
        const selected = option === theme;
        return (
          <label
            key={option}
            className="flex cursor-pointer flex-col gap-2 rounded-small border-ink bg-surface p-2 shadow-hard-sm flat:border-2 has-checked:bg-free has-checked:text-free-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-disabled:cursor-default"
          >
            <input
              type="radio"
              name="theme"
              value={option}
              checked={selected}
              onChange={() => void pick(option)}
              className="sr-only"
            />
            <ThemePreview theme={option} />
            <span className="flex min-h-6 items-center justify-center gap-1.5 text-[15px] font-semibold">
              {selected && <CheckIcon className="size-4" strokeWidth={2.8} aria-hidden />}
              {he.settings.theme.names[option]}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** A tiny home screen in the given theme: the page, a heading and three buttons. */
function ThemePreview({ theme }: { theme: Theme }) {
  return (
    <span
      data-theme={theme}
      aria-hidden
      className="flex flex-col gap-1.5 rounded-[10px] bg-background p-2.5 font-sans text-foreground"
    >
      <span className="font-heading text-[15px] leading-tight font-bold">{he.spot("12")}</span>
      <span className="h-5 rounded-small border-ink bg-primary shadow-hard-sm" />
      <span className="flex gap-1.5">
        <span className="h-5 flex-1 rounded-small border-ink bg-free shadow-hard-sm" />
        <span className="h-5 flex-1 rounded-small border-ink bg-urgent shadow-hard-sm" />
      </span>
    </span>
  );
}
