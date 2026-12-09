// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { Schemas } from "@/lib/api/client";
import { needsConsent } from "@/lib/privacy";

type Me = Schemas["MeOut"];

/**
 * Where a logged-in person belongs, from /api/me:
 * a member who hasn't agreed to the current privacy policy → /consent (DR-16);
 * no building yet → signup steps; pending → the waiting screen;
 * active anywhere → home; otherwise (suspended or left) → no access.
 */
export function pathFor(me: Me, hasInvite: boolean): string {
  const statuses = me.memberships.map((membership) => membership.status);
  // A member agrees to the current privacy policy before anything else (DR-16).
  const member = statuses.includes("active") || statuses.includes("pending");
  if (member && needsConsent(me.privacy_version, me.privacy_current)) return "/consent";
  if (statuses.includes("active")) return "/";
  if (statuses.includes("pending")) return "/pending";
  if (statuses.length > 0) return "/inactive";
  return hasInvite ? "/signup/details" : "/signup/building";
}

/** The letter for the profile circle: the first letter of the name. */
export function initialOf(fullName: string | null | undefined): string {
  const first = fullName?.trim().split(/\s+/)[0];
  return first ? Array.from(first)[0]! : "";
}

/** The first name, for "שלום, <name>". */
export function firstName(fullName: string | null | undefined): string {
  return fullName?.trim().split(/\s+/)[0] ?? "";
}

/** Password rule from design 6.2: at least 10 characters, at most 72 bytes. */
export function passwordProblem(password: string): "short" | "long" | null {
  if (Array.from(password).length < 10) return "short";
  if (new TextEncoder().encode(password).length > 72) return "long";
  return null;
}

/** Same rule as the server: 9–15 digits, an optional "+", and separators ignored. */
export function isPhone(value: string): boolean {
  return /^\+?[0-9]{9,15}$/.test(value.replace(/[\s\-().]/g, ""));
}

// The building code and spots from step 2, kept for step 3 in this tab only.
const JOIN_KEY = "valet.join";
export type JoinDraft = { joinCode: string; buildingName: string; spots: string[] };

// When the browser blocks storage, the draft lives here, for this page load (CR-28).
// Step 3 is a client-side navigation, so it still finds it.
let joinDraftInMemory: JoinDraft | null = null;

export function saveJoinDraft(draft: JoinDraft): void {
  joinDraftInMemory = draft;
  try {
    sessionStorage.setItem(JOIN_KEY, JSON.stringify(draft));
  } catch {
    // Blocked or full: the copy in memory is enough for the next step.
  }
}

export function getJoinDraft(): JoinDraft | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(JOIN_KEY) ?? "null") as JoinDraft | null;
    if (value && typeof value.joinCode === "string" && Array.isArray(value.spots)) return value;
  } catch {
    // Blocked storage, or a broken draft: fall back to memory.
  }
  return joinDraftInMemory;
}

export function clearJoinDraft(): void {
  joinDraftInMemory = null;
  try {
    sessionStorage.removeItem(JOIN_KEY);
  } catch {
    // Blocked storage held nothing.
  }
}
