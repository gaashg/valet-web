// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { api, run } from "@/lib/api/client";
import { pathFor } from "@/lib/flow";
import { getInviteToken } from "@/lib/invite";

/** After login or an email link: where this person should go next. */
export async function nextPathAfterAuth(): Promise<string> {
  const result = await run(api.GET("/api/me"));
  if (!result.ok) return "/";
  return pathFor(result.data, getInviteToken() !== null);
}
