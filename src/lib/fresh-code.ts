// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import type { ApiResult } from "@/lib/api/client";

/** The server's answer when an action needs a code from the last 5 minutes (open issue 21). */
export const FRESH_CODE_REQUIRED = "MFA_FRESH_REQUIRED";

/**
 * Runs `action`. When the server asks for a new two-factor code, `ask` asks the person
 * for one and resolves to whether it was checked; then the action runs once more.
 * Cancelled, the first answer stands, and its message says a new code is needed.
 */
export async function retryWithFreshCode<T>(
  action: () => Promise<ApiResult<T>>,
  ask: () => Promise<boolean>,
): Promise<ApiResult<T>> {
  const first = await action();
  if (first.ok || first.code !== FRESH_CODE_REQUIRED) return first;
  return (await ask()) ? action() : first;
}
