// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { he } from "@/strings/he";

type FieldProps = React.ComponentProps<typeof Input> & {
  label: string;
  hint?: string;
  error?: string | null;
  /** Required, and says so next to the label. Screen readers hear it from `required`. */
  markRequired?: boolean;
  /** Marked wrong, with the message shown elsewhere: `describedBy` names it. */
  invalid?: boolean;
  describedBy?: string;
};

/** A labelled input with an optional hint and error, linked for screen readers. */
export function Field({ label, hint, error, id, markRequired, invalid, describedBy, ...props }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className="flex flex-col gap-2">
      {/* The mark sits outside the label, so the field's name stays the label alone. */}
      <div className="flex items-center gap-2">
        <Label htmlFor={inputId}>{label}</Label>
        {markRequired && (
          <span aria-hidden className="text-[13px] leading-none text-muted-foreground">
            {he.fields.requiredMark}
          </span>
        )}
      </div>
      <Input
        id={inputId}
        required={markRequired || undefined}
        aria-invalid={error || invalid ? true : undefined}
        aria-describedby={[hintId, errorId, describedBy].filter(Boolean).join(" ") || undefined}
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-[13px] text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
