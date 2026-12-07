// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { ExternalLinkIcon } from "lucide-react";

import { he } from "@/strings/he";

export type Consent = { adult: boolean; policy: boolean };

/**
 * The boxes a person ticks before joining, and again when the policy changes (design
 * review DR-16): 18 or older, and the privacy policy with what neighbours see. The
 * policy opens in a new tab, so the form keeps what was typed.
 */
export function ConsentBoxes({
  value,
  onChange,
  askAdult = true,
  error,
}: {
  value: Consent;
  onChange: (value: Consent) => void;
  askAdult?: boolean;
  error?: string | null;
}) {
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? "consent-error" : undefined}>
      <legend className="sr-only">{he.privacy.title}</legend>
      <a
        href="/privacy"
        target="_blank"
        rel="noopener"
        className="flex min-h-12 items-center gap-2 text-[15px] font-semibold underline underline-offset-4"
      >
        <ExternalLinkIcon className="size-5 shrink-0" strokeWidth={2.6} aria-hidden />
        {he.signup.readPolicy}
      </a>
      {askAdult && (
        <Box checked={value.adult} onChange={(adult) => onChange({ ...value, adult })} label={he.signup.adult} />
      )}
      <Box checked={value.policy} onChange={(policy) => onChange({ ...value, policy })} label={he.signup.consent} />
      {error && (
        <p id="consent-error" className="text-[13px] font-bold text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Box({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-start gap-3 py-1.5 text-[15px] font-semibold">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        required
        className="mt-0.5 size-6 shrink-0 accent-secondary"
      />
      {label}
    </label>
  );
}

/** Whether the boxes this person was shown are all ticked. */
export function consentGiven(value: Consent, askAdult = true): boolean {
  return value.policy && (value.adult || !askAdult);
}
