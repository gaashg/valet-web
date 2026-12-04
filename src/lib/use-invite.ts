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
