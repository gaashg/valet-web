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
