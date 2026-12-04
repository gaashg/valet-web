// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useSyncExternalStore } from "react";

import { getInviteToken } from "@/lib/invite";

const noop = () => () => {};

/** Whether an invite token is waiting in this browser. False on the server. */
export function useHasInvite(): boolean {
  return useSyncExternalStore(
    noop,
    () => getInviteToken() !== null,
    () => false,
  );
}

/** "שלב N מתוך 3", or "מתוך 2" with an invite, which skips the building step. */
export function signupSteps(hasInvite: boolean): number {
  return hasInvite ? 2 : 3;
}
