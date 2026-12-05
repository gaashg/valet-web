// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { clearJoinDraft } from "@/lib/flow";
import { forgetLinkTokens } from "@/lib/guests";
import { clearInviteToken } from "@/lib/invite";

/**
 * Forget what this browser holds for the person who was logged in (CR-10): the
 * tokens of the guest links they made, and the invite and building code of a
 * signup they started. The guest device token and the theme cookie stay: they
 * aren't the person's.
 *
 * A session that ended by itself (its refresh token was rejected) keeps the
 * invite: a resident who left and was invited again may be why it ended.
 */
export function forgetThisPerson({ keepInvite = false }: { keepInvite?: boolean } = {}): void {
  forgetLinkTokens();
  clearJoinDraft();
  if (!keepInvite) clearInviteToken();
}
